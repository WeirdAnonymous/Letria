// Estratégia única de contexto, compartilhada entre navegador e servidor.
// O navegador envia no máximo CHAT_HISTORY_MAX_MESSAGES; o servidor aceita esse mesmo
// número e corta pelo orçamento de caracteres, mantendo sempre as mensagens mais novas.
// O que fica de fora continua coberto pelo "Resumo da história" da memória do projeto.

/** Quantas mensagens recentes entram no contexto enviado à Lia. */
export const CHAT_HISTORY_MAX_MESSAGES = 240;
/** Orçamento de caracteres do histórico recente (o que passa disso cai no resumo da memória). */
export const CHAT_HISTORY_CHAR_BUDGET = 120_000;
/** Orçamento total dos campos de memória do projeto no prompt. */
export const MEMORY_CHAR_BUDGET = 80_000;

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

export type Intent = "conversar" | "cena" | "revisar" | "planejar" | "alterar_projeto" | "criar_obra";

const INTENT_PATTERNS: [Intent, RegExp][] = [
  [
    "criar_obra",
    /\b(crie|cria|criar|escreva|escreve|escrever|desenvolva|desenvolver|invente|inventa|inventar|faz|faca|produza|produzir|construa|construir|quero|gostaria)\b.{0,120}\b(livro|romance|novela|historia|obra|saga|conto|trilogia)\b|\b(livro|romance|novela|historia|obra|saga|conto|trilogia)\b.{0,120}\b(do zero|inteiro|completo|por conta propria|sozinha|sozinho|escrever)\b/,
  ],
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
    /\b(escrev\w*|cena|continu\w*|segu(e|ir)|retom\w*|narr\w*|dialogo|capitulo \d+|proximo trecho|descrev\w*|parou no meio|do ponto em que)\b/,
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
    "O autor parece querer conversar ou tirar uma dúvida: responda de forma breve e calorosa. Use o histórico desta conversa se a pergunta for sobre o que já foi dito ou escrito aqui; não peça para colar de novo o que já está nas mensagens.",
  cena: "O autor parece querer uma cena, um trecho ou CONTINUAR o que já estava sendo escrito: use sua última resposta no histórico como ponto de partida. Se ela tiver sido cortada, retome do último parágrafo/frase sem repetir o que já existe. Escreva o texto completo pedido, com as fichas e a continuidade dos personagens.",
  revisar:
    "O autor parece querer revisão: preserve a voz dele, aponte as mudanças principais de forma curta e entregue o texto revisado.",
  planejar:
    "O autor parece querer planejamento: organize em tópicos claros (capítulos, conflitos, cronologia) e indique pontos em aberto. Se já houver um planejamento no histórico, continue ou ajuste a partir dele em vez de recomeçar do zero.",
  alterar_projeto:
    'O autor parece querer mudar uma informação do projeto: confirme exatamente o que muda e lembre que ele pode usar "Atualizar com a conversa" na memória para registrar.',
  criar_obra:
    "O autor está delegando a criação de uma obra. Atue como escritora, não apenas como planejadora: tome decisões criativas coerentes quando faltarem detalhes, desenvolva a obra de verdade e avance para a escrita. Se o escopo for grande demais para uma resposta, organize a execução em etapas e comece pela primeira entrega concreta, mantendo um plano consistente na memória. Faça perguntas somente se faltar uma informação indispensável ou houver uma restrição que impeça uma escolha responsável.",
};
