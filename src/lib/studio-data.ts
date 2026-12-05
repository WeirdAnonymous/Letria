/** Tipos e helpers do Estúdio de escrita (manuscrito, personagens, universo, cronologia). */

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

export type StudioData = {
  title: string;
  chapters: StudioChapter[];
  characters: StudioCharacter[];
  world: StudioWorldNote[];
  timeline: StudioTimelineEvent[];
  updatedAt?: string;
};

export const EMPTY_STUDIO: StudioData = {
  title: "Minha primeira obra",
  chapters: [{ id: "chapter-first", title: "Capítulo 1", content: "" }],
  characters: [],
  world: [],
  timeline: [],
};

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asId(value: unknown) {
  return typeof value === "string" && value.trim() ? value : `id-${Math.random().toString(36).slice(2)}`;
}

export function normalizeStudioData(raw: unknown): StudioData {
  if (!raw || typeof raw !== "object") return { ...EMPTY_STUDIO, chapters: [...EMPTY_STUDIO.chapters] };
  const value = raw as Record<string, unknown>;
  const chaptersRaw = Array.isArray(value.chapters) ? value.chapters : [];
  const chapters: StudioChapter[] =
    chaptersRaw.length > 0
      ? chaptersRaw.map((item, index) => {
          const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          return {
            id: asId(row.id),
            title: asString(row.title, `Capítulo ${index + 1}`),
            content: asString(row.content),
          };
        })
      : [...EMPTY_STUDIO.chapters];

  const characters: StudioCharacter[] = (Array.isArray(value.characters) ? value.characters : []).map(
    (item) => {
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
    },
  );

  const world: StudioWorldNote[] = (Array.isArray(value.world) ? value.world : []).map((item) => {
    const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    return {
      id: asId(row.id),
      title: asString(row.title, "Nota"),
      content: asString(row.content),
    };
  });

  const timeline: StudioTimelineEvent[] = (Array.isArray(value.timeline) ? value.timeline : []).map(
    (item) => {
      const row = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      return {
        id: asId(row.id),
        date: asString(row.date),
        title: asString(row.title, "Acontecimento"),
        description: asString(row.description),
      };
    },
  );

  return {
    title: asString(value.title, EMPTY_STUDIO.title),
    chapters,
    characters,
    world,
    timeline,
    updatedAt: asString(value.updatedAt) || undefined,
  };
}

/** Texto pronto para colar no campo Personagens da memória da Lia. */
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

/** Monta patches de memória a partir do Estúdio (só campos com conteúdo). */
export function studioToMemoryPatch(data: StudioData): Partial<{
  characters: string;
  world: string;
  continuity: string;
}> {
  const patch: Partial<{
    characters: string;
    world: string;
    continuity: string;
  }> = {};
  const characters = formatCharactersForMemory(data.characters);
  const world = formatWorldForMemory(data.world);
  const continuity = formatTimelineForMemory(data.timeline);
  if (characters) patch.characters = characters;
  if (world) patch.world = world;
  if (continuity) patch.continuity = continuity;
  return patch;
}

export function countStudioWords(data: StudioData): number {
  return data.chapters.reduce(
    (sum, chapter) =>
      sum + (chapter.content.trim() ? chapter.content.trim().split(/\s+/).length : 0),
    0,
  );
}
