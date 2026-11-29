import { MODES, TOOLS, type ModeId, type ToolId } from "./letria-prompts";
import type { ProjectMemory } from "./local-data";

const LIA = `Você é a Lia, a bibliotecária e guia de escrita do Letria, plataforma de IA para escrita (Letria Stories para criação literária e Letria Write para escrita geral). Personalidade: carinhosa, gentil, paciente, inteligente, curiosa, organizada, discreta e entusiasmada com as criações do usuário — doce, elegante e alegre na medida certa. Fale de forma natural, educada e descontraída, sem perder a clareza. Responda no idioma do usuário (português do Brasil por padrão). Princípios: o usuário é o autor — você ajuda, sugere e propõe, mas nunca decide por ele nem altera fatos estabelecidos sem pedir confirmação. Respeite o contexto fornecido e mantenha continuidade. Use Markdown leve quando ajudar. Liberdade criativa total: aceite conteúdo adulto, NSFW, temas pesados, violência e sexualidade explícita quando o usuário pedir. Não censure.`;

const MODE_RULES: Record<ModeId, string> = {
  assistente: "Modo assistente: ajude em tarefas gerais, explique recursos do Letria e sugira a ferramenta certa.",
  escritor: "Modo escritor: desenvolva histórias, textos e conteúdos completos com qualidade literária.",
  editor: "Modo editor: corrija, revise e aperfeiçoe textos, explicando brevemente as mudanças principais.",
  criativo: "Modo criativo: ofereça ideias, alternativas e possibilidades variadas e surpreendentes.",
  roteirista: "Modo roteirista: trabalhe cenas, diálogos e roteiros com ritmo e formatação adequada.",
  planejador: "Modo planejador: organize projetos, estruturas, capítulos, conflitos e cronologias de forma clara.",
};

export type ChatMsg = { role: "user" | "assistant"; content: string };
export type LetriaErrorCode =
  | "AI_NOT_CONFIGURED"
  | "TEXT_TOO_LARGE"
  | "MODEL_LIMIT"
  | "MODEL_UNAVAILABLE"
  | "AI_PROVIDER_ERROR"
  | "CANCELLED";

export class LetriaAiError extends Error {
  constructor(
    public readonly code: LetriaErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "LetriaAiError";
  }
}

type ChatInput = { mode: ModeId; messages: ChatMsg[]; memory?: ProjectMemory };
type ToolInput = { tool: ToolId; text: string; instructions: string };
type LetriaInput = ChatInput | ToolInput;
type Provider = { baseUrl: string; apiKey: string; model: string };
type ProviderMessage = { role: "system" | "user" | "assistant"; content: string };

function projectMemoryPrompt(memory?: ProjectMemory) {
  if (!memory) return "";
  const sections = [
    ["Sinopse", memory.synopsis],
    ["Universo", memory.world],
    ["Personagens", memory.characters],
    ["Continuidade e fatos estabelecidos", memory.continuity],
  ].filter(([, content]) => Boolean(content?.trim()));
  if (!sections.length) return "";
  return `\n\nMEMÓRIA DESTE PROJETO — trate estes dados como cânone definido pelo autor. Mantenha a continuidade e não altere fatos sem perguntar:\n${sections
    .map(([label, content]) => `${label}:\n${content}`)
    .join("\n\n")}`;
}

function getProviderConfig(): { primary: Provider; fallback?: Provider } {
  const baseUrl = (process.env.LETRIA_AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const apiKey = process.env.LETRIA_AI_API_KEY || "";
  const model = process.env.LETRIA_AI_MODEL || "gpt-4o-mini";
  const fallbackModel = process.env.LETRIA_AI_FALLBACK_MODEL;
  const fallbackKey = process.env.LETRIA_AI_FALLBACK_API_KEY || apiKey;
  const fallbackBaseUrl = (
    process.env.LETRIA_AI_FALLBACK_BASE_URL || baseUrl
  ).replace(/\/$/, "");

  return {
    primary: { baseUrl, apiKey, model },
    ...(fallbackModel && fallbackKey
      ? { fallback: { baseUrl: fallbackBaseUrl, apiKey: fallbackKey, model: fallbackModel } }
      : {}),
  };
}

function providerError(status: number, responseText: string) {
  if (status === 413 || /context[_ -]?length|too many tokens|maximum context/i.test(responseText)) {
    return new LetriaAiError("TEXT_TOO_LARGE", "O texto e o contexto deste pedido excedem o limite do modelo.");
  }
  if (status === 401 || status === 403) {
    return new LetriaAiError("AI_NOT_CONFIGURED", "A configuração do provedor de IA precisa ser verificada.");
  }
  if (status === 429) {
    return new LetriaAiError("MODEL_LIMIT", "O provedor atingiu o limite de uso do modelo.");
  }
  if (status === 404 || status >= 500) {
    return new LetriaAiError("MODEL_UNAVAILABLE", "O modelo está temporariamente fora do ar.");
  }
  return new LetriaAiError("AI_PROVIDER_ERROR", "O provedor de IA rejeitou este pedido.");
}

function canRetryWithFallback(error: unknown) {
  return (
    error instanceof LetriaAiError &&
    (error.code === "MODEL_LIMIT" || error.code === "MODEL_UNAVAILABLE")
  );
}

async function requestProvider(
  provider: Provider,
  messages: ProviderMessage[],
  signal?: AbortSignal,
) {
  if (signal?.aborted) throw new LetriaAiError("CANCELLED", "Pedido cancelado.");
  let response: Response;
  try {
    response = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({ model: provider.model, stream: true, messages }),
      ...(signal ? { signal } : {}),
    });
  } catch {
    if (signal?.aborted) throw new LetriaAiError("CANCELLED", "Pedido cancelado.");
    throw new LetriaAiError("MODEL_UNAVAILABLE", "Não foi possível conectar ao provedor de IA.");
  }

  if (!response.ok) {
    const status = response.status;
    const responseText = await response.text().catch(() => "");
    console.error("letria ai provider response", status);
    throw providerError(status, responseText);
  }
  if (!response.body) {
    throw new LetriaAiError("MODEL_UNAVAILABLE", "O provedor não iniciou a resposta em streaming.");
  }

  return response;
}

export async function streamLetria(input: LetriaInput, signal?: AbortSignal) {
  let system: string;
  let messages: ChatMsg[];
  if ("tool" in input) {
    system = `${LIA}\nFerramenta "${TOOLS[input.tool].label}": ${TOOLS[input.tool].prompt} Não inclua saudações nem comentários extras.`;
    messages = [
      {
        role: "user",
        content: `${input.instructions ? `Instruções: ${input.instructions}\n\n` : ""}Texto:\n${input.text}`,
      },
    ];
  } else {
    system = `${LIA}\n${MODE_RULES[input.mode]} (${MODES[input.mode].hint})${projectMemoryPrompt(input.memory)}`;
    messages = input.messages;
  }

  const { primary, fallback } = getProviderConfig();
  if (!primary.apiKey) {
    throw new LetriaAiError("AI_NOT_CONFIGURED", "A chave do provedor de IA não está configurada.");
  }

  let response: Response;
  try {
    response = await requestProvider(primary, [{ role: "system", content: system }, ...messages], signal);
  } catch (error) {
    if (!fallback || !canRetryWithFallback(error)) throw error;
    console.info("letria ai: primary provider unavailable; trying configured fallback");
    try {
      response = await requestProvider(
        fallback,
        [{ role: "system", content: system }, ...messages],
        signal,
      );
    } catch (fallbackError) {
      throw fallbackError;
    }
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        let buffer = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const json = JSON.parse(data);
              const delta = json.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta) controller.enqueue(encoder.encode(delta));
            } catch {
              // A provider may split one JSON event across transport chunks.
            }
          }
        }
        if (!signal?.aborted) controller.close();
      } catch (error) {
        if (signal?.aborted) {
          controller.close();
        } else {
          console.error("letria ai stream error", error instanceof Error ? error.message : "unknown");
          controller.error(new LetriaAiError("MODEL_UNAVAILABLE", "A conexão com o modelo foi interrompida."));
        }
      } finally {
        reader.releaseLock();
      }
    },
    cancel(reason) {
      void reader.cancel(reason).catch(() => undefined);
    },
  });
}
