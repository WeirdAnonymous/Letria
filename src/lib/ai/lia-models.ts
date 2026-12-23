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
    /** Limites altos o bastante para textos longos, sem pedir saídas absurdas ao provedor. */
    chatOutputTokens: envInt("LETRIA_AI_MAX_OUTPUT_TOKENS", 16384, 256, 65536),
    toolOutputTokens: envInt("LETRIA_AI_MAX_TOOL_OUTPUT_TOKENS", 24576, 256, 65536),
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
  const isNemotronUltra = /(^|\/)nvidia\/nemotron-3-ultra-550b-a55b(?::free)?$/i.test(model);
  const nemotronThinking = process.env["LETRIA_AI_NEMOTRON_THINKING"] !== "false";
  const reasoningBudget = envInt("LETRIA_AI_NEMOTRON_REASONING_BUDGET", 2048, 128, 32768);
  // Mantém o raciocínio do Nemotron, mas limita o orçamento para evitar que ele
  // passe vários minutos pensando antes de começar a resposta visível.
  const providerOptions = isNemotronUltra
    ? {
        provider: {
          options: {
            nvidia: {
              ...(nemotronThinking ? { reasoning_budget: reasoningBudget } : {}),
              chat_template_kwargs: { enable_thinking: nemotronThinking },
            },
          },
        },
      }
    : {};
  if (isReasoningModel(model)) {
    return { ...base, ...providerOptions, max_completion_tokens: options.maxOutputTokens };
  }
  return {
    ...base,
    ...providerOptions,
    temperature: 0.2 + (creativity / 100) * 0.8,
    max_tokens: options.maxOutputTokens,
  };
}
