// Configuração e limites do provedor de IA (somente servidor: lê process.env).
export type Provider = { baseUrl: string; apiKey: string; model: string };

export function getProviderConfig(): Provider {
  return {
    baseUrl: (process.env["LETRIA_AI_BASE_URL"] || "https://api.openai.com/v1").replace(/\/+$/, ""),
    apiKey: process.env["LETRIA_AI_API_KEY"] || "",
    model: process.env["LETRIA_AI_MODEL"] || "gpt-4o-mini",
  };
}

function envInt(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export function limits() {
  return {
    /** Tokens de saída máximos numa conversa. */
    chatOutputTokens: envInt("LETRIA_AI_MAX_OUTPUT_TOKENS", 160000, 256, 640000),
    /** Ferramentas reescrevem textos inteiros, então podem gerar mais. */
    toolOutputTokens: envInt("LETRIA_AI_MAX_TOOL_OUTPUT_TOKENS", 640000, 256, 720000),
    /** Tempo total máximo de uma resposta, incluindo o streaming. */
    requestTimeoutMs: envInt("LETRIA_AI_TIMEOUT_MS", 6000_000, 10_000, 12000_000),
    /** Respostas simultâneas por pessoa/endereço (por instância do servidor). */
    maxConcurrent: envInt("LETRIA_MAX_CONCURRENT_PER_VISITOR", 2, 1, 20),
  };
}

/** Modelos de raciocínio (o1, o3, o4, gpt-5…) não aceitam temperature e usam max_completion_tokens. */
export function isReasoningModel(model: string) {
  return /(^|\/)(o\d|gpt-5)/i.test(model);
}

export function buildRequestBody(
  model: string,
  messages: { role: string; content: string }[],
  options: { creativity: number; maxOutputTokens: number },
) {
  const creativity = Number.isFinite(options.creativity)
    ? Math.max(0, Math.min(100, options.creativity))
    : 60;
  const base = { model, stream: true, messages };
  if (isReasoningModel(model)) return { ...base, max_completion_tokens: options.maxOutputTokens };
  return {
    ...base,
    temperature: 0.2 + (creativity / 100) * 0.8,
    max_tokens: options.maxOutputTokens,
  };
}
