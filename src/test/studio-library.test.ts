import { describe, expect, it } from "vitest";
import {
  buildLibraryContext,
  buildStudioContextForChat,
  createEmptyLibrary,
  mergeStudioLibraries,
  normalizeStudioLibrary,
  type StudioLibraryItem,
} from "@/lib/studio-data";

const item = (overrides: Partial<StudioLibraryItem> = {}): StudioLibraryItem => ({
  id: "ref-1",
  title: "Mapa da cidade",
  description: "Referência de cenário",
  category: "Referência",
  workId: "work-1",
  url: "",
  createdAt: "2026-12-01T00:00:00.000Z",
  ...overrides,
});

describe("Biblioteca integrada ao Estúdio", () => {
  it("normaliza bibliotecas antigas sem materiais", () => {
    const normalized = normalizeStudioLibrary({ works: [{ id: "work-1", title: "Obra", chapters: [] }] });
    expect(normalized.libraryItems).toEqual([]);
  });

  it("preserva a referência ao texto integral de documentos locais", () => {
    const normalized = normalizeStudioLibrary({
      works: [{ id: "work-1", title: "Obra", chapters: [] }],
      libraryItems: [{ ...item(), documentId: "document-1" }],
    });
    expect(normalized.libraryItems[0]?.documentId).toBe("document-1");
  });

  it("mantém os materiais ao mesclar bibliotecas", () => {
    const base = createEmptyLibrary();
    const workId = base.activeWorkId;
    const reference = item({ workId });
    const local = { ...base, libraryItems: [reference] };
    const cloud = { ...base, libraryItems: [] };
    expect(mergeStudioLibraries(local, cloud).libraryItems).toContainEqual(reference);
  });

  it("leva fichas, cronologia, cenas e capítulos do Estúdio para o chat da Lia", () => {
    const library = createEmptyLibrary();
    const work = library.works[0]!;
    work.title = "Romance de teste";
    work.characters.push({ id: "c1", name: "Ana", age: "19", role: "Protagonista", appearance: "Cabelos escuros", personality: "Observadora", description: "Investigadora", relationships: "Irmã de Rui", secrets: "Conhece a carta" });
    work.timeline.push({ id: "t1", date: "Dia 1", title: "A carta chega", description: "Ana recebe a carta" });
    work.scenes.push({ id: "s1", title: "A estação", summary: "Ana encontra Rui", chapterId: "chapter-first", characters: "Ana, Rui", notes: "Chove" });
    work.chapters.push({ id: "ch2", title: "A carta", content: "Ana abre a carta e descobre a mensagem escondida." });
    const context = buildStudioContextForChat(work, "O que Ana descobre na carta?");
    expect(context).toContain("PERSONAGENS CADASTRADOS");
    expect(context).toContain("Idade: 19");
    expect(context).toContain("CRONOLOGIA CADASTRADA");
    expect(context).toContain("A estação");
    expect(context).toContain("Ana abre a carta");
  });

  it("usa somente materiais associados à obra solicitada", () => {
    const context = buildLibraryContext([
      item({ workId: "work-1" }),
      item({ id: "ref-2", title: "Outra obra", workId: "work-2" }),
      item({ id: "ref-3", title: "Removida", deletedAt: "2026-12-02T00:00:00.000Z" }),
    ], "work-1");
    expect(context).toContain("Mapa da cidade");
    expect(context).not.toContain("Outra obra");
    expect(context).not.toContain("Removida");
  });
});
