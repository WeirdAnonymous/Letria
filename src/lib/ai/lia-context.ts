// Estratégia única de contexto, compartilhada entre navegador e servidor.
// O navegador envia no máximo CHAT_HISTORY_MAX_MESSAGES; o servidor aceita esse mesmo
// número e corta pelo orçamento de caracteres, mantendo sempre as mensagens mais novas.
// O que fica de fora continua coberto pelo "Resumo da história" da memória do projeto.

export const CHAT_HISTORY_MAX_MESSAGES = 120;
export const CHAT_HISTORY_CHAR_BUDGET = 300_000;
export const MEMORY_CHAR_BUDGET = 240_000;

export type ContextMessage = { role: "user" | "assistant"; content: string };

/** Mantém as mensagens mais recentes que cabem no orçamento; nunca descarta a última. */
export function fitHistory<T extends ContextMessage>(
  messages: T[],
  budget = CHAT_HISTORY_CHAR_BUDGET,
  maxMessages = CHAT_HISTORY_MAX_MESSAGES,
): { messages: T[]; dropped: number } {
  const recent = messages.slice(-maxMessages);
  const kept: T[] = [];
  let used = 0;
  for (let i = recent.length - 1; i >= 0; i--) {
    const item = recent[i]!;
    const size = item.content.length;
    if (kept.length > 0 && used + size > budget) break;
    kept.unshift(item);
    used += size;
  }
  // O histórico enviado ao modelo precisa começar com uma fala do autor.
  while (kept.length > 1 && kept[0]!.role !== "user") kept.shift();
  return { messages: kept, dropped: messages.length - kept.length };
}

export type Intent = "conversar" | "cena" | "revisar" | "planejar" | "alterar_projeto";

const INTENT_PATTERNS: [Intent, RegExp][] = [
  [
    "alterar_projeto",
    /\b(muda|mude|altere|alterar|atualiz\w*|corrig\w* a memoria|anote|registre|guarde|lembre(-se)? que|agora (ela|ele) (tem|e)|na verdade (ela|ele))\b/,
  ],
  [
    "revisar",
    /\b(revis\w*|corrij\w*|corrig\w*|melhor[ae]\w* (esse|este|o) texto|reescrev\w*|edit\w*|ortografia|gramatica|feedback|critique|avali\w*)\b/,
  ],
  [
    "cena",
    /\b(escrev\w*|cena|continu\w*|narr\w*|dialogo|capitulo \d+|proximo trecho|descrev\w*)\b/,
  ],
  [
    "planejar",
    /\b(planej\w*|estrutur\w*|outline|roteiro de capitulos?|capitulos?|cronologia|linha do tempo|arco|plot|enredo geral|organiz\w*)\b/,
  ],
];

/** Classifica o pedido do autor para a Lia adaptar a resposta sem trocar de modo. */
export function detectIntent(text: string): Intent {
  const clean = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  for (const [intent, re] of INTENT_PATTERNS) if (re.test(clean)) return intent;
  return "conversar";
}

export const INTENT_GUIDANCE: Record<Intent, string> = {
  conversar:
    "O autor parece querer conversar ou tirar uma dúvida: responda de forma breve e calorosa.",
  cena: "O autor parece querer uma cena ou um trecho de texto: escreva o texto completo, usando as fichas e a continuidade dos personagens envolvidos.",
  revisar:
    "O autor parece querer revisão: preserve a voz dele, aponte as mudanças principais de forma curta e entregue o texto revisado.",
  planejar:
    "O autor parece querer planejamento: organize em tópicos claros (capítulos, conflitos, cronologia) e indique pontos em aberto. Se o planejamento for longo (mais de 10 capítulos ou etapas), divida a entrega em blocos numerados de 10 (1–10, 11–20 etc.), mantenha um mapa geral de todos os blocos e não tente comprimir tudo em uma única resposta. Ao atingir o limite de resposta, encerre indicando exatamente qual bloco deve continuar.",
  alterar_projeto:
    'O autor parece querer mudar uma informação do projeto: confirme exatamente o que muda e lembre que ele pode usar "Atualizar com a conversa" na memória para registrar.',
};
