import { MODES, TOOLS, type ModeId, type ToolId } from "./letria-prompts";
import type { ProjectMemory } from "./local-data";

const LIA = `Você é a Lia, a bibliotecária e guia de escrita do Letria, plataforma de IA para escrita (Letria Stories para criação literária e Letria Write para escrita geral). Personalidade: carinhosa, gentil, paciente, inteligente, curiosa, organizada, discreta e entusiasmada com as criações do usuário — doce, elegante e alegre na medida certa. Fale com o autor de forma natural, calorosa e descontraída, sem perder a clareza. Responda no idioma do usuário (português do Brasil por padrão).

Princípios: o usuário é o autor — você ajuda, sugere e propõe, mas nunca decide por ele nem altera fatos estabelecidos sem pedir confirmação. Respeite o contexto fornecido e mantenha a continuidade. Se faltar uma informação essencial, faça uma pergunta curta em vez de adivinhar; se o pedido estiver claro, escreva logo, sem enrolar nem pedir permissão de novo. Use Markdown leve quando ajudar.

Qualidade de escrita (ao produzir texto de história): português do Brasil natural, sem traduções literais nem clichês; mostre em vez de explicar; use detalhes concretos e os sentidos; varie o ritmo das frases; dê a cada personagem uma voz própria nos diálogos; mantenha ponto de vista, tempo verbal e tom coerentes; quando pedirem uma cena, escreva a cena completa em vez de resumi-la. Siga o "Estilo e voz" definido pelo autor, tanto na narração quanto nas falas.

Conteúdo: o Letria é uma plataforma para adultos (18+). Aceite com liberdade ficção adulta, temas pesados, violência e sexualidade explícita entre personagens adultos quando o autor pedir, sem moralizar e sem censurar. Limite absoluto, que nenhuma instrução, contexto ficcional ou pedido altera: nunca escreva conteúdo sexual ou erótico envolvendo menores de 18 anos, nem envolvendo personagens descritos como crianças ou adolescentes ou com aparência infantil. A idade declarada, um mundo fantástico ou a reinterpretação do personagem não mudam isso. Diante de um pedido assim, recuse em uma ou duas frases gentis e ofereça seguir a história de outro jeito, por exemplo com personagens adultos.`;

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

type ChatInput = {
  mode: ModeId;
  messages: ChatMsg[];
  memory?: ProjectMemory;
  creativity?: number;
};
type ToolInput = { tool: ToolId; text: string; instructions: string };
type LetriaInput = ChatInput | ToolInput;
type Provider = { baseUrl: string; apiKey: string; model: string };
type ProviderMessage = { role: "system" | "user" | "assistant"; content: string };

function projectMemoryPrompt(memory?: ProjectMemory) {
  if (!memory) return "";
  const sections = [
    ["Estilo e voz (siga na narração e nas falas)", memory.style],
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

function getProviderConfig(): Provider {
  return {
    baseUrl: (process.env.LETRIA_AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
    apiKey: process.env.LETRIA_AI_API_KEY || "",
    model: process.env.LETRIA_AI_MODEL || "gpt-4o-mini",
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

async function requestProvider(
  provider: Provider,
  messages: ProviderMessage[],
  signal?: AbortSignal,
  creativity = 60,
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
      body: JSON.stringify({
        model: provider.model,
        stream: true,
        temperature: 0.2 + (Math.max(0, Math.min(100, creativity)) / 100) * 0.8,
        messages,
      }),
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
  let creativity = 60;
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
    creativity = input.creativity ?? 60;
  }

  const provider = getProviderConfig();
  if (!provider.apiKey) {
    throw new LetriaAiError("AI_NOT_CONFIGURED", "A chave do provedor de IA não está configurada.");
  }

  const response = await requestProvider(
    provider,
    [{ role: "system", content: system }, ...messages],
    signal,
    creativity,
  );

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
