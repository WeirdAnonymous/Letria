/** Tipos e helpers do Estúdio — biblioteca de obras + fichas. */

export type StudioChapter = { id: string; title: string; content: string };

/** Ficha individual do banco de personagens. */
export type StudioCharacter = {
  id: string;
  name: string;
  age: string;
  /** Ex.: protagonista, antagonista, coadjuvante */
  role: string;
  appearance: string;
  personality: string;
  description: string;
  relationships: string;
  secrets: string;
};

export type StudioWorldNote = { id: string; title: string; content: string };
export type StudioTimelineEvent = {
  id: string;
  date: string;
  title: string;
  description: string;
};

/** Uma obra (livro) dentro do Estúdio. */
export type StudioWork = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  /** Projeto do Assistente ligado a esta obra (memória/conversa). */
  linkedProjectId?: string;
  chapters: StudioChapter[];
  characters: StudioCharacter[];
  world: StudioWorldNote[];
  timeline: StudioTimelineEvent[];
};

/** Biblioteca do Estúdio (várias obras). */
export type StudioLibrary = {
  version: 2;
  works: StudioWork[];
  activeWorkId: string;
};

/** Formato legado (uma única obra). Mantido para migração. */
export type StudioData = {
  title: string;
  chapters: StudioChapter[];
  characters: StudioCharacter[];
  world: StudioWorldNote[];
  timeline: StudioTimelineEvent[];
  updatedAt?: string;
  linkedProjectId?: string;
};

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asId(value: unknown) {
  return typeof value === "string" && value.trim()
    ? value
    : `id-${Math.random().toString(36).slice(2)}`;
}

function nowIso() {
  return new Date().toISOString();
}

export function createEmptyWork(title = "Minha primeira obra"): StudioWork {
  const now = nowIso();
  return {
    id: asId(undefined),
    title,
    createdAt: now,
    updatedAt: now,
    chapters: [{ id: "chapter-first", title: "Capítulo 1", content: "" }],
    characters: [],
    world: [],
    timeline: [],
  };
}

export function createEmptyLibrary(): StudioLibrary {
  const work = createEmptyWork();
  return { version: 2, works: [work], activeWorkId: work.id };
}

export const EMPTY_STUDIO: StudioData = {
  title: "Minha primeira obra",
  chapters: [{ id: "chapter-first", title: "Capítulo 1", content: "" }],
  characters: [],
  world: [],
  timeline: [],
};

function normalizeChapters(raw: unknown): StudioChapter[] {
  const list = Array.isArray(raw) ? raw : [];
  if (!list.length) return [{ id: "chapter-first", title: "Capítulo 1", content: "" }];
  return list.map((item, index) => {
    const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      id: asId(row.id),
      title: asString(row.title, `Capítulo ${index + 1}`),
      content: asString(row.content),
    };
  });
}

function normalizeCharacters(raw: unknown): StudioCharacter[] {
  return (Array.isArray(raw) ? raw : []).map((item) => {
    const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      id: asId(row.id),
      name: asString(row.name, "Sem nome"),
      age: asString(row.age),
      role: asString(row.role),
      appearance: asString(row.appearance),
      personality: asString(row.personality),
      description: asString(row.description),
      relationships: asString(row.relationships),
      secrets: asString(row.secrets),
    };
  });
}

function normalizeWorld(raw: unknown): StudioWorldNote[] {
  return (Array.isArray(raw) ? raw : []).map((item) => {
    const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      id: asId(row.id),
      title: asString(row.title, "Nota"),
      content: asString(row.content),
    };
  });
}

function normalizeTimeline(raw: unknown): StudioTimelineEvent[] {
  return (Array.isArray(raw) ? raw : []).map((item) => {
    const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      id: asId(row.id),
      date: asString(row.date),
      title: asString(row.title, "Acontecimento"),
      description: asString(row.description),
    };
  });
}

export function normalizeStudioWork(raw: unknown): StudioWork {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const now = nowIso();
  const linked =
    typeof value.linkedProjectId === "string" && value.linkedProjectId.trim()
      ? value.linkedProjectId.trim()
      : undefined;
  return {
    id: asId(value.id),
    title: asString(value.title, "Obra sem título"),
    createdAt: asString(value.createdAt, now),
    updatedAt: asString(value.updatedAt, now),
    ...(linked ? { linkedProjectId: linked } : {}),
    chapters: normalizeChapters(value.chapters),
    characters: normalizeCharacters(value.characters),
    world: normalizeWorld(value.world),
    timeline: normalizeTimeline(value.timeline),
  };
}

/** Aceita biblioteca v2 ou formato legado de uma obra só. */
export function normalizeStudioLibrary(raw: unknown): StudioLibrary {
  if (!raw || typeof raw !== "object") return createEmptyLibrary();
  const value = raw as Record<string, unknown>;

  if (Array.isArray(value.works)) {
    const works = value.works.map(normalizeStudioWork);
    if (!works.length) return createEmptyLibrary();
    const active =
      typeof value.activeWorkId === "string" && works.some((w) => w.id === value.activeWorkId)
        ? value.activeWorkId
        : works[0]!.id;
    return { version: 2, works, activeWorkId: active };
  }

  // Legado: um único StudioData com chapters no root.
  if (Array.isArray(value.chapters) || typeof value.title === "string") {
    const work = normalizeStudioWork({
      id: value.id ?? "legacy-work",
      title: value.title,
      createdAt: value.createdAt ?? value.updatedAt,
      updatedAt: value.updatedAt,
      linkedProjectId: value.linkedProjectId,
      chapters: value.chapters,
      characters: value.characters,
      world: value.world,
      timeline: value.timeline,
    });
    return { version: 2, works: [work], activeWorkId: work.id };
  }

  return createEmptyLibrary();
}

/** Compat: normaliza qualquer payload para “obra ativa” no formato antigo. */
export function normalizeStudioData(raw: unknown): StudioData {
  const lib = normalizeStudioLibrary(raw);
  const work = lib.works.find((w) => w.id === lib.activeWorkId) ?? lib.works[0]!;
  return workToStudioData(work);
}

export function workToStudioData(work: StudioWork): StudioData {
  return {
    title: work.title,
    chapters: work.chapters,
    characters: work.characters,
    world: work.world,
    timeline: work.timeline,
    updatedAt: work.updatedAt,
    ...(work.linkedProjectId ? { linkedProjectId: work.linkedProjectId } : {}),
  };
}

export function getActiveWork(library: StudioLibrary): StudioWork {
  return library.works.find((w) => w.id === library.activeWorkId) ?? library.works[0]!;
}

export function upsertActiveWork(library: StudioLibrary, patch: Partial<StudioWork>): StudioLibrary {
  const active = getActiveWork(library);
  const next: StudioWork = normalizeStudioWork({
    ...active,
    ...patch,
    id: active.id,
    updatedAt: nowIso(),
  });
  return {
    version: 2,
    activeWorkId: active.id,
    works: library.works.map((w) => (w.id === active.id ? next : w)),
  };
}

/** Mescla duas bibliotecas por id de obra (updatedAt mais novo vence). */
export function mergeStudioLibraries(local: StudioLibrary, cloud: StudioLibrary): StudioLibrary {
  const map = new Map<string, StudioWork>();
  for (const work of cloud.works) map.set(work.id, work);
  for (const work of local.works) {
    const existing = map.get(work.id);
    if (!existing) {
      map.set(work.id, work);
      continue;
    }
    const localTs = Date.parse(work.updatedAt) || 0;
    const cloudTs = Date.parse(existing.updatedAt) || 0;
    map.set(work.id, localTs >= cloudTs ? work : existing);
  }
  const works = [...map.values()].sort(
    (a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0),
  );
  if (!works.length) return createEmptyLibrary();
  const activeId =
    local.works.some((w) => w.id === local.activeWorkId) && map.has(local.activeWorkId)
      ? local.activeWorkId
      : works[0]!.id;
  return { version: 2, works, activeWorkId: activeId };
}

/** Texto pronto para o campo Personagens da memória da Lia. */
export function formatCharactersForMemory(characters: StudioCharacter[]): string {
  if (!characters.length) return "";
  return characters
    .map((c) => {
      const lines = [
        `## ${c.name || "Sem nome"}`,
        c.role ? `Papel: ${c.role}` : "",
        c.age ? `Idade: ${c.age}` : "",
        c.appearance ? `Aparência: ${c.appearance}` : "",
        c.personality ? `Personalidade: ${c.personality}` : "",
        c.description ? `Descrição: ${c.description}` : "",
        c.relationships ? `Relações: ${c.relationships}` : "",
        c.secrets ? `Segredos (não revelar sem necessidade): ${c.secrets}` : "",
      ].filter(Boolean);
      return lines.join("\n");
    })
    .join("\n\n");
}

export function formatWorldForMemory(world: StudioWorldNote[]): string {
  if (!world.length) return "";
  return world
    .map((note) => `## ${note.title || "Nota"}\n${note.content || ""}`.trim())
    .join("\n\n");
}

export function formatTimelineForMemory(timeline: StudioTimelineEvent[]): string {
  if (!timeline.length) return "";
  return timeline
    .map((event) => {
      const head = [event.date, event.title].filter(Boolean).join(" — ");
      return `## ${head || "Acontecimento"}\n${event.description || ""}`.trim();
    })
    .join("\n\n");
}

export function studioToMemoryPatch(data: {
  characters: StudioCharacter[];
  world: StudioWorldNote[];
  timeline: StudioTimelineEvent[];
}): Partial<{ characters: string; world: string; continuity: string }> {
  const patch: Partial<{ characters: string; world: string; continuity: string }> = {};
  const characters = formatCharactersForMemory(data.characters);
  const world = formatWorldForMemory(data.world);
  const continuity = formatTimelineForMemory(data.timeline);
  if (characters) patch.characters = characters;
  if (world) patch.world = world;
  if (continuity) patch.continuity = continuity;
  return patch;
}

export function countStudioWords(data: { chapters: StudioChapter[] }): number {
  return data.chapters.reduce(
    (sum, chapter) =>
      sum + (chapter.content.trim() ? chapter.content.trim().split(/\s+/).length : 0),
    0,
  );
}
