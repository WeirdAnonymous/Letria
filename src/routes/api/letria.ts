import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { MAX_INPUT_CHARS } from "@/lib/local-data";
import { MODES, TOOLS } from "@/lib/letria-prompts";
import { LetriaAiError, streamLetria } from "@/lib/letria-ai.server";
import { consumeDailyRequest, getVisitorKey } from "@/lib/rate-limit.server";
import { getUserIdFromRequest, isLoginRequired } from "@/lib/auth.server";

const modeIds = Object.keys(MODES) as [keyof typeof MODES, ...(keyof typeof MODES)[]];
const toolIds = Object.keys(TOOLS) as [keyof typeof TOOLS, ...(keyof typeof TOOLS)[]];
const memorySchema = z.object({
  style: z.string().max(40000).default(""),
  synopsis: z.string().max(80000),
  world: z.string().max(120000),
  characters: z.string().max(160000),
  continuity: z.string().max(120000),
});
const schema = z.union([
  z.object({
    mode: z.enum(modeIds),
    messages: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(200000) }))
      .min(1)
      .max(400),
    memory: memorySchema.optional(),
    creativity: z.number().min(0).max(100).optional(),
  }),
  z.object({
    tool: z.enum(toolIds),
    text: z.string().min(1).max(MAX_INPUT_CHARS),
    instructions: z.string().max(50000),
  }),
]);

const errorMessages: Record<string, string> = {
  AI_NOT_CONFIGURED: "A configuração da IA precisa ser verificada. Avise a pessoa responsável pelo Letria.",
  TEXT_TOO_LARGE: `O texto ou o contexto ficou grande demais para o modelo. Reduza o conteúdo e tente novamente (máximo de ${MAX_INPUT_CHARS.toLocaleString("pt-BR")} caracteres no campo).`,
  MODEL_LIMIT: "O provedor atingiu o limite de uso. Tente novamente mais tarde.",
  MODEL_UNAVAILABLE: "Os modelos de IA estão temporariamente fora do ar. Tente novamente em alguns minutos.",
  AI_PROVIDER_ERROR: "O provedor de IA não aceitou o pedido. Revise o texto ou tente novamente.",
  DAILY_LIMIT: "Este endereço de rede atingiu o limite diário de pedidos. Tente novamente amanhã.",
  INVALID_REQUEST: "O pedido está inválido ou grande demais. Revise o texto e tente novamente.",
  ORIGIN_NOT_ALLOWED: "Este pedido veio de um endereço não autorizado.",
  LOGIN_REQUIRED: "Entre na sua conta (ícone de pessoa no topo) para conversar com a Lia.",
};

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

function jsonError(code: string, status: number, message = errorMessages[code] ?? errorMessages.INVALID_REQUEST) {
  return Response.json(
    { code, message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export const Route = createFileRoute("/api/letria")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (origin) {
          try {
            if (new URL(origin).origin !== new URL(request.url).origin) {
              return jsonError("ORIGIN_NOT_ALLOWED", 403);
            }
          } catch {
            return jsonError("ORIGIN_NOT_ALLOWED", 403);
          }
        }

        const userId = await getUserIdFromRequest(request);
        if (!userId && isLoginRequired()) return jsonError("LOGIN_REQUIRED", 401);

        const raw = await readRequestBody(request, 5_000_000).catch(() => null);
        if (raw === null) return jsonError("TEXT_TOO_LARGE", 413);
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          return jsonError("INVALID_REQUEST", 400);
        }
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
          const detail = parsed.error.issues.some((issue) => issue.code === "too_big");
          return jsonError(detail ? "TEXT_TOO_LARGE" : "INVALID_REQUEST", detail ? 413 : 400);
        }

        if ("messages" in parsed.data) {
          const totalChars = parsed.data.messages.reduce((sum, message) => sum + message.content.length, 0);
          const latestUserMessage = [...parsed.data.messages].reverse().find((message) => message.role === "user");
          const memoryChars = parsed.data.memory
            ? Object.values(parsed.data.memory).reduce((sum, value) => sum + value.length, 0)
            : 0;
          if (
            !latestUserMessage ||
            latestUserMessage.content.length > MAX_INPUT_CHARS ||
            totalChars + memoryChars > 800_000
          ) {
            return jsonError("TEXT_TOO_LARGE", 413);
          }
        }

        const usage = consumeDailyRequest(userId ? `user:${userId}` : getVisitorKey(request));
        if (!usage.allowed) {
          const tomorrow = new Date();
          tomorrow.setUTCHours(24, 0, 0, 0);
          return new Response(JSON.stringify({ code: "DAILY_LIMIT", message: errorMessages.DAILY_LIMIT }), {
            status: 429,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "no-store",
              "Retry-After": String(Math.max(1, Math.ceil((tomorrow.getTime() - Date.now()) / 1000))),
              "X-RateLimit-Limit": String(usage.limit),
              "X-RateLimit-Remaining": "0",
            },
          });
        }

        try {
          const stream = await streamLetria(parsed.data, request.signal);
          return new Response(stream, {
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store",
              "X-RateLimit-Limit": String(usage.limit),
              "X-RateLimit-Remaining": String(usage.remaining),
            },
          });
        } catch (error) {
          if (error instanceof LetriaAiError) {
            const status =
              error.code === "TEXT_TOO_LARGE"
                ? 413
                : error.code === "MODEL_LIMIT"
                  ? 503
                  : error.code === "AI_NOT_CONFIGURED"
                    ? 503
                    : 502;
            return jsonError(error.code, status);
          }
          console.error("letria ai request error", error instanceof Error ? error.message : "unknown");
          return jsonError("MODEL_UNAVAILABLE", 503);
        }
      },
    },
  },
});
