import { getAccessToken } from "@/lib/supabase";

export type LetriaClientErrorCode =
  | "AI_NOT_CONFIGURED"
  | "TEXT_TOO_LARGE"
  | "MODEL_LIMIT"
  | "MODEL_UNAVAILABLE"
  | "AI_PROVIDER_ERROR"
  | "DAILY_LIMIT"
  | "INVALID_REQUEST"
  | "ORIGIN_NOT_ALLOWED"
  | "LOGIN_REQUIRED";

const CLIENT_MESSAGES: Record<LetriaClientErrorCode, string> = {
  AI_NOT_CONFIGURED: "A configuração da IA precisa ser verificada. Avise a pessoa responsável pelo Letria.",
  TEXT_TOO_LARGE: "O texto ficou grande demais para o modelo. Reduza o conteúdo e tente novamente.",
  MODEL_LIMIT: "O provedor atingiu o limite de uso. Tente novamente mais tarde.",
  MODEL_UNAVAILABLE: "O modelo está fora do ar ou a conexão foi interrompida. Tente novamente em alguns minutos.",
  AI_PROVIDER_ERROR: "O provedor de IA não aceitou este pedido. Revise o texto ou tente novamente.",
  DAILY_LIMIT: "Este endereço de rede atingiu o limite diário de pedidos. Tente novamente amanhã.",
  INVALID_REQUEST: "O pedido está inválido. Revise o texto e tente novamente.",
  ORIGIN_NOT_ALLOWED: "Este pedido veio de um endereço não autorizado.",
  LOGIN_REQUIRED: "Entre na sua conta (ícone de pessoa no topo) para conversar com a Lia.",
};

export class LetriaClientError extends Error {
  constructor(
    public readonly code: LetriaClientErrorCode,
    message = CLIENT_MESSAGES[code],
  ) {
    super(message);
    this.name = "LetriaClientError";
  }
}

export async function streamLetria(
  body: unknown,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
) {
  let res: Response;
  const token = await getAccessToken();
  try {
    res = await fetch("/api/letria", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new LetriaClientError("MODEL_UNAVAILABLE");
  }

  if (!res.ok) {
    const payload = (await res.json().catch(() => null)) as
      | { code?: string; message?: string }
      | null;
    const knownCodes: LetriaClientErrorCode[] = [
      "AI_NOT_CONFIGURED",
      "TEXT_TOO_LARGE",
      "MODEL_LIMIT",
      "MODEL_UNAVAILABLE",
      "AI_PROVIDER_ERROR",
      "DAILY_LIMIT",
      "INVALID_REQUEST",
      "ORIGIN_NOT_ALLOWED",
      "LOGIN_REQUIRED",
    ];
    const code =
      payload?.code && knownCodes.includes(payload.code as LetriaClientErrorCode)
        ? (payload.code as LetriaClientErrorCode)
        : "MODEL_UNAVAILABLE";
    throw new LetriaClientError(code, payload?.message || undefined);
  }
  if (!res.body) throw new LetriaClientError("MODEL_UNAVAILABLE");

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      onChunk(dec.decode(value, { stream: true }));
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new LetriaClientError("MODEL_UNAVAILABLE");
  } finally {
    reader.releaseLock();
  }
}
