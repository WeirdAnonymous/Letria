// Transporte até o provedor de IA. As instruções da Lia ficam em src/lib/ai/.
import type { ModeId, ToolId } from "./letria-prompts";
import type { ProjectMemory } from "./local-data";
import { buildChatPrompt, buildToolPrompt, STREAM_ERROR_MARKER, type LetriaErrorCode } from "./ai";
import { buildRequestBody, getProviderConfig, limits, type Provider } from "./ai/lia-models";

export type ChatMsg = { role: "user" | "assistant"; content: string };

export class LetriaAiError extends Error {
  constructor(
    public readonly code: LetriaErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = "LetriaAiError";
  }
}

type ChatInput = {
  mode: ModeId;
  messages: ChatMsg[];
  memory?: Partial<ProjectMemory> | undefined;
  creativity?: number | undefined;
  tone?: { formality?: number; verbosity?: number; warmth?: number };
};
type ToolInput = { tool: ToolId; text: string; instructions: string };
export type LetriaInput = ChatInput | ToolInput;

export type StreamUsage = {
  inputChars: number;
  outputChars: number;
  finished: boolean;
  firstTokenMs: number | null;
  totalMs: number;
};

/** Classifica a resposta de erro do provedor em um código que o autor entende. */
export function providerError(status: number, responseText: string): LetriaAiError {
  if (
    status === 413 ||
    /context[_ -]?length|too many tokens|maximum context|context window/i.test(responseText)
  ) {
    return new LetriaAiError("CONTEXT_TOO_LARGE");
  }
  if (status === 401 || status === 403) return new LetriaAiError("AI_NOT_CONFIGURED");
  if (status === 429) return new LetriaAiError("MODEL_LIMIT");
  if (status === 408 || status === 504) return new LetriaAiError("TIMEOUT");
  if (
    /model_not_found|does not exist|unsupported (parameter|value)|not supported with this model|invalid model/i.test(
      responseText,
    ) ||
    (status === 404 && /model/i.test(responseText))
  ) {
    return new LetriaAiError("MODEL_INCOMPATIBLE");
  }
  if (status >= 500 || status === 404) return new LetriaAiError("MODEL_UNAVAILABLE");
  return new LetriaAiError("AI_PROVIDER_ERROR");
}

async function requestProvider(
  provider: Provider,
  body: unknown,
  signal: AbortSignal,
  timeout: AbortSignal,
) {
  let response: Response;
  try {
    response = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.apiKey}` },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (timeout.aborted) throw new LetriaAiError("TIMEOUT");
    if (signal.aborted) throw new LetriaAiError("CANCELLED");
    console.error("letria ai connection error", error instanceof Error ? error.message : "unknown");
    throw new LetriaAiError("CONNECTION_FAILED");
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    console.error("letria ai provider response", response.status);
    throw providerError(response.status, text);
  }
  if (!response.body) throw new LetriaAiError("MODEL_UNAVAILABLE");
  return response;
}

export async function streamLetria(
  input: LetriaInput,
  clientSignal?: AbortSignal,
  onDone?: (usage: StreamUsage) => void,
  contentMode: "juvenile" | "adult" = "adult",
): Promise<ReadableStream<Uint8Array>> {
  const startedAt = Date.now();
  const provider = getProviderConfig();
  if (!provider.apiKey) throw new LetriaAiError("AI_NOT_CONFIGURED");
  const cfg = limits();

  const isTool = "tool" in input;
  const prompt = isTool
    ? buildToolPrompt({ ...input, contentMode })
    : buildChatPrompt({ ...input, contentMode });
  const messages = [{ role: "system", content: prompt.system }, ...prompt.messages];
  const inputChars = messages.reduce((sum, m) => sum + m.content.length, 0);
  const body = buildRequestBody(provider.model, messages, {
    creativity: isTool ? 40 : (input.creativity ?? 60),
    maxOutputTokens: isTool ? cfg.toolOutputTokens : cfg.chatOutputTokens,
  });

  const internal = new AbortController();
  const timeout = AbortSignal.timeout(cfg.requestTimeoutMs);
  const signal = AbortSignal.any([
    internal.signal,
    timeout,
    ...(clientSignal ? [clientSignal] : []),
  ]);

  let outputChars = 0;
  let firstTokenMs: number | null = null;
  let reported = false;
  const report = (finished: boolean) => {
    if (reported) return;
    reported = true;
    onDone?.({
      inputChars,
      outputChars,
      finished,
      firstTokenMs,
      totalMs: Date.now() - startedAt,
    });
  };

  let response: Response;
  try {
    response = await requestProvider(provider, body, signal, timeout);
  } catch (error) {
    report(false);
    throw error;
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let closed = false;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (text: string) => {
        if (firstTokenMs === null) firstTokenMs = Date.now() - startedAt;
        outputChars += text.length;
        controller.enqueue(encoder.encode(text));
      };
      const failWith = (code: LetriaErrorCode) => {
        // Mantém o texto parcial no navegador e avisa o motivo no fim do stream.
        if (!closed) controller.enqueue(encoder.encode(`${STREAM_ERROR_MARKER}${code}`));
      };
      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) return;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") return;
        let json: {
          error?: unknown;
          choices?: { delta?: { content?: unknown }; finish_reason?: unknown }[];
        };
        try {
          json = JSON.parse(data);
        } catch {
          return; // evento incompleto ou de outro tipo: ignora em vez de derrubar a resposta
        }
        if (json.error) throw new LetriaAiError("STREAM_INTERRUPTED");
        const delta = json.choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta) emit(delta);
      };

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || "";
          lines.forEach(processLine);
        }
        buffer += decoder.decode();
        if (buffer) processLine(buffer);
        report(true);
      } catch (error) {
        report(false);
        if (clientSignal?.aborted) {
          // o autor parou: só encerra
        } else if (timeout.aborted) {
          failWith("TIMEOUT");
        } else {
          console.error(
            "letria ai stream error",
            error instanceof Error ? error.message : "unknown",
          );
          failWith(error instanceof LetriaAiError ? error.code : "STREAM_INTERRUPTED");
        }
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // já liberado
        }
        if (!closed) {
          closed = true;
          controller.close();
        }
      }
    },
    async cancel(reason) {
      closed = true;
      report(false);
      internal.abort();
      try {
        await reader.cancel(reason);
      } catch {
        // já encerrado
      }
    },
  });
}
