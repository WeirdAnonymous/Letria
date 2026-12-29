import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { MAX_INPUT_CHARS, MAX_TOOL_INPUT_CHARS } from "@/lib/local-data";
import { MODES, TOOLS } from "@/lib/letria-prompts";
import { LetriaAiError, streamLetria } from "@/lib/letria-ai.server";
import {
  acquireSlot,
  consumeDailyRequest,
  getVisitorKey,
  recordOutput,
} from "@/lib/rate-limit.server";
import { getUserFromRequest, isLoginRequired } from "@/lib/auth.server";
import { limits } from "@/lib/ai/lia-models";
import {
  CHAT_HISTORY_MAX_MESSAGES,
  ERROR_MESSAGES,
  ERROR_STATUS,
  violatesMinorSafety,
  violatesJuvenileSafety,
  type LetriaErrorCode,
} from "@/lib/ai";

const MAX_BODY_BYTES = 8_000_000;
const MAX_TOTAL_CHARS = 1_200_000;

const modeIds = Object.keys(MODES) as [keyof typeof MODES, ...(keyof typeof MODES)[]];
const toolIds = Object.keys(TOOLS) as [keyof typeof TOOLS, ...(keyof typeof TOOLS)[]];
const memorySchema = z.object({
  style: z.string().max(40000).default(""),
  synopsis: z.string().max(80000).default(""),
  world: z.string().max(120000).default(""),
  characters: z.string().max(160000).default(""),
  continuity: z.string().max(120000).default(""),
  summary: z.string().max(120000).default(""),
  timeline: z.string().max(120000).default(""),
  canon: z.string().max(120000).default(""),
  narrative: z.string().max(80000).default(""),
  outline: z.string().max(120000).default(""),
});
export const requestSchema = z.union([
  z.object({
    mode: z.enum(modeIds),
    messages: z
      .array(
        z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(MAX_INPUT_CHARS) }),
      )
      .min(1)
      .max(CHAT_HISTORY_MAX_MESSAGES),
    memory: memorySchema.optional(),
    creativity: z.number().min(0).max(100).optional(),
    tone: z
      .object({
        formality: z.number().min(0).max(100),
        verbosity: z.number().min(0).max(100),
        warmth: z.number().min(0).max(100),
      })
      .optional(),
  }),
  z.object({
    tool: z.enum(toolIds),
    text: z.string().min(1).max(MAX_TOOL_INPUT_CHARS),
    instructions: z.string().max(50000),
  }),
]);

async function readRequestBody(request: Request, maxBytes: number) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let body = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
  return body + decoder.decode();
}

function jsonError(code: LetriaErrorCode, extraHeaders: Record<string, string> = {}) {
  return Response.json(
    { code, message: ERROR_MESSAGES[code] },
    {
      status: ERROR_STATUS[code] ?? 502,
      headers: { "Cache-Control": "no-store", ...extraHeaders },
    },
  );
}

export const Route = createFileRoute("/api/letria")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (origin) {
          try {
            if (new URL(origin).origin !== new URL(request.url).origin)
              return jsonError("ORIGIN_NOT_ALLOWED");
          } catch {
            return jsonError("ORIGIN_NOT_ALLOWED");
          }
        }

        const user = await getUserFromRequest(request);
        if (!user && isLoginRequired()) return jsonError("LOGIN_REQUIRED");
        const headerMode = request.headers.get("x-letria-content-mode");
        const requestedMode =
          headerMode === "juvenile" || headerMode === "adult" ? headerMode : null;
        // A escolha salva na conta prevalece sobre o cabeçalho do navegador.
        const contentMode = user?.contentMode ?? requestedMode;
        if (!contentMode) return jsonError("AGE_NOT_CONFIRMED");

        const raw = await readRequestBody(request, MAX_BODY_BYTES).catch(() => null);
        if (raw === null) return jsonError("TEXT_TOO_LARGE");
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          return jsonError("INVALID_REQUEST");
        }
        const parsed = requestSchema.safeParse(body);
        if (!parsed.success) {
          const tooBig = parsed.error.issues.some((issue) => issue.code === "too_big");
          return jsonError(tooBig ? "TEXT_TOO_LARGE" : "INVALID_REQUEST");
        }
        const data = parsed.data;

        let inputChars: number;
        let screened: string;
        if ("messages" in data) {
          const memoryChars = data.memory
            ? Object.values(data.memory).reduce((s, v) => s + v.length, 0)
            : 0;
          inputChars = data.messages.reduce((s, m) => s + m.content.length, 0) + memoryChars;
          const lastUser = [...data.messages].reverse().find((m) => m.role === "user");
          if (!lastUser) return jsonError("INVALID_REQUEST");
          if (inputChars > MAX_TOTAL_CHARS) return jsonError("CONTEXT_TOO_LARGE");
          // Triagem só da mensagem atual do autor. Triar o histórico inteiro fazia
          // um falso positivo antigo travar todas as mensagens seguintes da conversa.
          screened = lastUser.content;
        } else {
          inputChars = data.text.length + data.instructions.length;
          screened = `${data.instructions}\n${data.text}`;
        }
        // Triagem no servidor: não depende do prompt nem do navegador.
        if (violatesMinorSafety(screened)) return jsonError("SAFETY_BLOCKED");
        if (contentMode === "juvenile" && violatesJuvenileSafety(screened))
          return jsonError("SAFETY_BLOCKED");

        const visitor = user ? `user:${user.id}` : getVisitorKey(request);
        const release = acquireSlot(visitor, limits().maxConcurrent);
        if (!release) return jsonError("TOO_MANY_CONCURRENT", { "Retry-After": "10" });

        const usage = await consumeDailyRequest(visitor, inputChars);
        if (!usage.allowed) {
          release();
          const tomorrow = new Date();
          tomorrow.setUTCHours(24, 0, 0, 0);
          return jsonError("DAILY_LIMIT", {
            "Retry-After": String(Math.max(1, Math.ceil((tomorrow.getTime() - Date.now()) / 1000))),
            "X-RateLimit-Limit": String(usage.limit),
            "X-RateLimit-Remaining": "0",
          });
        }

        try {
          const stream = await streamLetria(
            "messages" in data ? {
              mode: data.mode, messages: data.messages,
              ...(data.memory ? { memory: data.memory } : {}),
              ...(data.creativity !== undefined ? { creativity: data.creativity } : {}),
              ...(data.tone ? { tone: data.tone } : {}),
            } : data,
            request.signal,
            ({ outputChars, firstTokenMs, totalMs, inputChars: promptChars, finished }) => {
              release();
              void recordOutput(visitor, outputChars);
              console.info("letria ai timing", {
              model: process.env["LETRIA_AI_MODEL"] || "gpt-4o-mini",
              promptChars,
              outputChars,
              firstTokenMs,
              totalMs,
              finished,
            });
            },
            contentMode,
          );
          return new Response(stream, {
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store",
              "X-RateLimit-Limit": String(usage.limit),
              "X-RateLimit-Remaining": String(usage.remaining),
            },
          });
        } catch (error) {
          release();
          if (error instanceof LetriaAiError)
            return jsonError(error.code === "CANCELLED" ? "CONNECTION_FAILED" : error.code);
          console.error(
            "letria ai request error",
            error instanceof Error ? error.message : "unknown",
          );
          return jsonError("MODEL_UNAVAILABLE");
        }
      },
    },
  },
});
