// Atualização progressiva da memória: em vez de olhar só as últimas mensagens,
// processa tudo o que ainda não foi incorporado (a partir de memoryCursor), em lotes
// que cabem no limite de envio. Cada lote atualiza a memória usada pelo lote seguinte.
import type { ProjectMemory, StoredMessage } from "../local-data";

export const MEMORY_KEYS: (keyof ProjectMemory)[] = [
  "style",
  "synopsis",
  "world",
  "characters",
  "continuity",
  "summary",
  "timeline",
  "canon",
  "narrative",
  "outline",
];

const LABELS: Record<keyof ProjectMemory, string> = {
  style: "Estilo e voz",
  synopsis: "Sinopse",
  world: "Universo e regras",
  characters: "Personagens",
  continuity: "Continuidade",
  summary: "Resumo da história até agora",
  timeline: "Linha do tempo",
  canon: "Cânone e status das informações",
  narrative: "Estado atual da narrativa",
  outline: "Planejamento da obra",
};

export function formatMemory(memory: ProjectMemory) {
  return MEMORY_KEYS.map((key) => `${LABELS[key]}:\n${memory[key] || "(vazio)"}`).join("\n\n");
}

/** Teto de caracteres da memória atual dentro de cada pedido de atualização. */
export const MEMORY_SHARE = 0.4;

/** Memória cortada para caber em `max` caracteres, dividindo o espaço entre os campos. */
export function fitMemory(memory: ProjectMemory, max: number): ProjectMemory {
  const total = MEMORY_KEYS.reduce((s, k) => s + (memory[k] || "").length, 0);
  if (total <= max) return memory;
  const next = { ...memory };
  let budget = max;
  // Campos menores entram inteiros; o que sobra é dividido entre os maiores (mantém o começo).
  const keys = [...MEMORY_KEYS].sort((a, b) => (memory[a] || "").length - (memory[b] || "").length);
  keys.forEach((key, i) => {
    const share = Math.floor(budget / (keys.length - i));
    const value = memory[key] || "";
    next[key] = value.length <= share ? value : `${value.slice(0, Math.max(0, share - 3))}…`;
    budget -= next[key].length;
  });
  return next;
}

/**
 * Mensagens ainda não incorporadas, em lotes. `room` é o total aceito por pedido
 * (memória + conversa); cada lote usa só o que sobra depois da memória atual.
 * Se o cursor aponta para uma mensagem que não existe mais (apagada), não reprocessa
 * a conversa inteira (duplicaria a memória): pega só o trecho mais recente.
 */
export function pendingBatches(
  messages: StoredMessage[],
  cursor: string | undefined,
  room: number,
  memory?: ProjectMemory,
) {
  const memoryChars = memory
    ? formatMemory(fitMemory(memory, Math.floor(room * MEMORY_SHARE))).length
    : 0;
  const convoRoom = Math.max(500, room - memoryChars - 200);
  const valid = messages.filter((m) => !m.error && m.content.trim());
  let pending: StoredMessage[];
  if (!cursor) pending = valid;
  else {
    const index = valid.findIndex((m) => m.id === cursor);
    if (index >= 0) pending = valid.slice(index + 1);
    else {
      pending = [];
      let size = 0;
      for (const message of [...valid].reverse()) {
        size += message.content.length + 10;
        if (pending.length && size > convoRoom) break;
        pending.unshift(message);
      }
    }
  }
  const batches: StoredMessage[][] = [];
  let current: StoredMessage[] = [];
  let size = 0;
  for (const message of pending) {
    const line = message.content.length + 10;
    if (current.length && size + line > convoRoom) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(message);
    size += line;
  }
  if (current.length) batches.push(current);
  return batches;
}

/** Quantas mensagens válidas ainda não entraram na memória (a partir do cursor). */
export function pendingMessageCount(messages: StoredMessage[], cursor: string | undefined) {
  const valid = messages.filter((m) => !m.error && m.content.trim());
  if (!cursor) return valid.length;
  const index = valid.findIndex((m) => m.id === cursor);
  if (index < 0) return Math.min(valid.length, 20);
  return Math.max(0, valid.length - index - 1);
}

/** A partir deste número de mensagens pendentes, sugerimos atualizar a memória. */
export const MEMORY_UPDATE_THRESHOLD = 16;

/** Texto de um lote: nunca passa de `room` caracteres, mesmo com memória grande. */
export function batchText(memory: ProjectMemory, batch: StoredMessage[], room: number) {
  const memoryText = formatMemory(fitMemory(memory, Math.floor(room * MEMORY_SHARE)));
  const head = `MEMÓRIA ATUAL:\n${memoryText}\n\nNOVAS MENSAGENS DA CONVERSA:\n`;
  const conversation = batch
    .map((m) => `${m.role === "user" ? "Autor" : "Lia"}: ${m.content}`)
    .join("\n\n")
    .slice(-Math.max(0, room - head.length));
  return head + conversation;
}

/** Lê o JSON devolvido pela Lia; campos ausentes mantêm o valor anterior. */
export function parseMemoryResponse(output: string, previous: ProjectMemory): ProjectMemory {
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("formato");
  const value = JSON.parse(output.slice(start, end + 1)) as Record<string, unknown>;
  const next = { ...previous };
  for (const key of MEMORY_KEYS) {
    if (typeof value[key] === "string") next[key] = (value[key] as string).trim();
  }
  return next;
}
