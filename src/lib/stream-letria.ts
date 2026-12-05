import { getAccessToken } from "@/lib/supabase";
import {
  ERROR_MESSAGES,
  isLetriaErrorCode,
  STREAM_ERROR_MARKER,
  type LetriaErrorCode,
} from "@/lib/ai/lia-errors";
import { getStoredContentMode } from "@/lib/age";

export type LetriaClientErrorCode = LetriaErrorCode;

export class LetriaClientError extends Error {
  constructor(
    public readonly code: LetriaClientErrorCode,
    message = ERROR_MESSAGES[code],
    /** Texto que já tinha chegado quando a resposta foi interrompida. */
    public readonly partial = "",
  ) {
    super(message);
    this.name = "LetriaClientError";
  }
}

/** Separa o texto do marcador de erro que o servidor envia no fim de um stream cortado. */
export function splitStreamError(text: string): { text: string; code: LetriaErrorCode | null } {
  const index = text.indexOf(STREAM_ERROR_MARKER);
  if (index < 0) return { text, code: null };
  const code = text.slice(index + STREAM_ERROR_MARKER.length).trim();
  return {
    text: text.slice(0, index),
    code: isLetriaErrorCode(code) ? code : "STREAM_INTERRUPTED",
  };
}

export type StreamMeta = {
  rateLimit?: number;
  rateRemaining?: number;
};

export async function streamLetria(
  body: unknown,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<StreamMeta> {
  let res: Response;
  const token = await getAccessToken();
  try {
    res = await fetch("/api/letria", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(getStoredContentMode() ? { "X-Letria-Content-Mode": getStoredContentMode()! } : {}),
      },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new LetriaClientError("CONNECTION_FAILED");
  }

  if (!res.ok) {
    const payload = (await res.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    const code = isLetriaErrorCode(payload?.code) ? payload.code : "MODEL_UNAVAILABLE";
    throw new LetriaClientError(code, payload?.message || undefined);
  }
  if (!res.body) throw new LetriaClientError("MODEL_UNAVAILABLE");

  const rateLimit = Number(res.headers.get("X-RateLimit-Limit") || "");
  const rateRemaining = Number(res.headers.get("X-RateLimit-Remaining") || "");
  const meta: StreamMeta = {
    ...(Number.isFinite(rateLimit) ? { rateLimit } : {}),
    ...(Number.isFinite(rateRemaining) ? { rateRemaining } : {}),
  };

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  // Segura um pedacinho do fim para não repassar um marcador de erro pela metade.
  const hold = STREAM_ERROR_MARKER.length + 32;
  let pending = "";
  let received = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += dec.decode(value, { stream: true });
      if (pending.includes(STREAM_ERROR_MARKER)) continue;
      if (pending.length > hold) {
        const out = pending.slice(0, pending.length - hold);
        pending = pending.slice(out.length);
        received += out;
        onChunk(out);
      }
    }
    pending += dec.decode();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new LetriaClientError("STREAM_INTERRUPTED", undefined, received + pending);
  } finally {
    reader.releaseLock();
  }
  const { text, code } = splitStreamError(pending);
  if (text) {
    received += text;
    onChunk(text);
  }
  if (code) throw new LetriaClientError(code, undefined, received);
  return meta;
}
