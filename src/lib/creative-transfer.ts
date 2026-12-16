import type { StudioLibrary } from "@/lib/studio-data";

export type CreativeDestination = "chapter" | "scene" | "library";
export type CreativeTransfer = {
  id: string;
  title: string;
  content: string;
  source: string;
  workId: string;
  destination: CreativeDestination;
  createdAt: string;
};

/** Explicitly copy a text to its destination; never edit existing canon or memory. */
export function transferCreativeText(library: StudioLibrary, input: CreativeTransfer): StudioLibrary {
  if (!input.content.trim()) throw new Error("O texto está vazio.");
  const work = library.works.find((entry) => entry.id === input.workId);
  if (input.destination !== "library" && !work) throw new Error("Escolha uma obra existente.");
  if (input.workId && !work) throw new Error("A obra escolhida não está mais disponível.");
  const title = input.title.trim() || "Novo texto";
  if (input.destination === "library") {
    return {
      ...library,
      libraryItems: [{
        id: input.id, title, description: `Origem: ${input.source}\n\n${input.content}`,
        category: "Ideia", workId: input.workId || null, url: "",
        createdAt: input.createdAt, updatedAt: input.createdAt,
      }, ...library.libraryItems],
    };
  }
  return {
    ...library,
    works: library.works.map((entry) => entry.id !== input.workId ? entry : {
      ...entry,
      updatedAt: input.createdAt,
      ...(input.destination === "chapter"
        ? { chapters: [...entry.chapters, { id: input.id, title, content: input.content }] }
        : { scenes: [...entry.scenes, { id: input.id, title, summary: input.content,
          characters: "", chapterId: "", notes: `Origem: ${input.source} · Rascunho, não incorporado ao manuscrito.` }] }),
    }),
  };
}

/** Move by stable ID so chapter and scene links survive reordering. */
export function moveChapter<T extends { id: string }>(chapters: T[], id: string, offset: -1 | 1): T[] {
  const index = chapters.findIndex((entry) => entry.id === id);
  const destination = index + offset;
  if (index < 0 || destination < 0 || destination >= chapters.length) return chapters;
  const next = [...chapters];
  const [chapter] = next.splice(index, 1);
  if (!chapter) return chapters;
  next.splice(destination, 0, chapter);
  return next;
}