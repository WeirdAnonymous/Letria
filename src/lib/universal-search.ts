/**
 * Busca universal do Letria: procura em obras do Estúdio, Biblioteca, memória
 * da Lia, conversas e textos salvos das Ferramentas, sempre indicando a origem.
 * Função pura: recebe os dados já lidos do aparelho e não altera nada.
 */
import type { SavedDraft, WritingProject } from "./local-data";
import type { StudioLibrary } from "./studio-data";

export type UniversalArea = "estudio" | "biblioteca" | "memoria" | "conversa" | "ferramentas" | "atelie" | "write";

export type UniversalHit = {
  area: UniversalArea;
  /** Tipo legível do item: Capítulo, Personagem, Material… */
  kind: string;
  title: string;
  snippet: string;
  /** Onde o item mora, para o autor saber a origem. */
  origin: string;
  workId?: string;
  chapterId?: string;
  projectId?: string;
  draftId?: string;
  score: number;
};

export const AREA_LABEL: Record<UniversalArea, string> = {
  estudio: "Estúdio",
  biblioteca: "Biblioteca",
  memoria: "Memória da Lia",
  conversa: "Conversas",
  ferramentas: "Ferramentas",
  atelie: "Ateliê",
  write: "Write",
};

const MEMORY_LABEL: Record<string, string> = {
  style: "Estilo e voz",
  synopsis: "Sinopse",
  world: "Universo",
  characters: "Personagens",
  continuity: "Continuidade",
  summary: "Resumo da história",
  timeline: "Linha do tempo",
  canon: "Cânone",
  narrative: "Estado da narrativa",
  outline: "Planejamento da obra",
};

/** Remove acentos e caixa para que "Joao" encontre "João". */
export function normalizeForSearch(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function makeSnippet(text: string, terms: string[]): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const norm = normalizeForSearch(flat);
  let idx = -1;
  for (const t of terms) {
    idx = norm.indexOf(t);
    if (idx >= 0) break;
  }
  if (idx < 0) return flat.slice(0, 140);
  const start = Math.max(0, idx - 50);
  return `${start > 0 ? "…" : ""}${flat.slice(start, start + 150)}${start + 150 < flat.length ? "…" : ""}`;
}

/** Pontua: todos os termos precisam aparecer; título vale mais que corpo. */
function scoreOf(title: string, body: string, terms: string[]): number {
  const t = normalizeForSearch(title);
  const b = normalizeForSearch(body);
  let score = 0;
  for (const term of terms) {
    const inTitle = t.includes(term);
    const inBody = b.includes(term);
    if (!inTitle && !inBody) return 0;
    score += inTitle ? 3 : 1;
  }
  return score;
}

export function universalSearch(
  input: { studio: StudioLibrary | null; projects: WritingProject[]; drafts: SavedDraft[] },
  query: string,
  limit = 80,
): UniversalHit[] {
  const terms = normalizeForSearch(query).split(/\s+/).filter((t) => t.length > 0);
  if (!terms.length) return [];
  const hits: UniversalHit[] = [];
  const add = (hit: Omit<UniversalHit, "score" | "snippet">, body: string) => {
    const score = scoreOf(hit.title, body, terms);
    if (score > 0) hits.push({ ...hit, score, snippet: makeSnippet(body || hit.title, terms) });
  };

  const studio = input.studio;
  if (studio) {
    for (const work of studio.works) {
      const origin = `Obra: ${work.title || "Sem título"}`;
      for (const ch of work.chapters)
        add({ area: "estudio", kind: "Capítulo", title: ch.title || "Capítulo", origin, workId: work.id, chapterId: ch.id }, ch.content);
      for (const c of work.characters)
        add(
          { area: "estudio", kind: "Personagem", title: c.name || "Personagem", origin, workId: work.id },
          [c.role, c.age, c.appearance, c.personality, c.description, c.relationships, c.secrets].filter(Boolean).join("\n"),
        );
      for (const n of work.world)
        add({ area: "estudio", kind: "Universo", title: n.title || "Elemento do universo", origin, workId: work.id }, n.content);
      for (const e of work.timeline)
        add({ area: "estudio", kind: "Cronologia", title: e.title || "Acontecimento", origin, workId: work.id }, `${e.date}\n${e.description}`);
      for (const s of work.scenes)
        add(
          { area: "estudio", kind: "Cena", title: s.title || "Cena", origin, workId: work.id, ...(s.chapterId ? { chapterId: s.chapterId } : {}) },
          `${s.summary}\n${s.characters}\n${s.notes}`,
        );
    }
    for (const item of studio.libraryItems) {
      if (item.deletedAt) continue;
      const owner = item.workId ? studio.works.find((w) => w.id === item.workId)?.title : null;
      add(
        { area: "biblioteca", kind: item.category, title: item.title, origin: owner ? `Biblioteca · ${owner}` : "Biblioteca geral", ...(item.workId ? { workId: item.workId } : {}) },
        `${item.description}\n${item.url}`,
      );
    }
  }

  for (const project of input.projects) {
    const origin = `Projeto da Lia: ${project.title || "Sem título"}`;
    for (const [key, label] of Object.entries(MEMORY_LABEL)) {
      const value = (project.memory as Record<string, string | undefined>)[key] ?? "";
      if (value.trim()) add({ area: "memoria", kind: label, title: label, origin, projectId: project.id }, value);
    }
    for (const m of project.messages) {
      if (!m.content.trim()) continue;
      add(
        { area: "conversa", kind: m.role === "user" ? "Sua mensagem" : "Resposta da Lia", title: project.title || "Conversa", origin, projectId: project.id },
        m.content,
      );
    }
  }

  for (const d of input.drafts) {
    const area = d.tool === "atelier" ? "atelie" : d.tool === "write" ? "write" : "ferramentas";
    add({ area, kind: area === "atelie" ? "Experimento" : area === "write" ? "Documento" : "Texto salvo", title: d.title || d.tool, origin: `${AREA_LABEL[area]} · versão guardada`, draftId: d.id }, `${d.output}\n${d.text}`);
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
