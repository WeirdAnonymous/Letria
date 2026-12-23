import { describe, expect, it } from "vitest";
import {
  buildLibraryContext,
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
