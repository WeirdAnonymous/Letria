import { MODES, TOOLS, type ModeId, type ToolId } from "./letria-prompts";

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

/**
 * Stream via API OpenAI-compatible.
 * Configure no .env:
 *   LETRIA_AI_BASE_URL=https://api.openai.com/v1
 *   LETRIA_AI_API_KEY=sk-...
 *   LETRIA_AI_MODEL=gpt-4o-mini
 */
export async function streamLetria(
  input: { mode: ModeId; messages: ChatMsg[] } | { tool: ToolId; text: string; instructions: string },
) {
  let system: string;
  let msgs: ChatMsg[];

  if ("tool" in input) {
    system = `${LIA}\nFerramenta "${TOOLS[input.tool].label}": ${TOOLS[input.tool].prompt} Não inclua saudações nem comentários extras.`;
    msgs = [
      {
        role: "user",
        content: `${input.instructions ? `Instruções: ${input.instructions}\n\n` : ""}Texto:\n${input.text}`,
      },
    ];
  } else {
    system = `${LIA}\n${MODE_RULES[input.mode]} (${MODES[input.mode].hint})`;
    msgs = input.messages;
  }

  const baseUrl = (process.env.LETRIA_AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const apiKey = process.env.LETRIA_AI_API_KEY;
  const model = process.env.LETRIA_AI_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    const enc = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          enc.encode(
            "Configure as variáveis de ambiente LETRIA_AI_API_KEY (e opcionalmente LETRIA_AI_BASE_URL e LETRIA_AI_MODEL) para a Lia funcionar.",
          ),
        );
        controller.close();
      },
    });
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      stream: true,
      messages: [{ role: "system", content: system }, ...msgs.map((m) => ({ role: m.role, content: m.content }))],
    }),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => "");
    console.error("letria ai error", res.status, errText);
    const enc = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(enc.encode("\n\n_Desculpe, tive um probleminha agora. Pode tentar de novo?_"));
        controller.close();
      },
    });
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  const enc = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        let buffer = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += dec.decode(value, { stream: true });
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
              if (typeof delta === "string" && delta) controller.enqueue(enc.encode(delta));
            } catch {
              // ignore partial json
            }
          }
        }
      } catch (e) {
        console.error("letria ai stream error", e);
        controller.enqueue(enc.encode("\n\n_Desculpe, tive um probleminha agora. Pode tentar de novo?_"));
      }
      controller.close();
    },
  });
}
