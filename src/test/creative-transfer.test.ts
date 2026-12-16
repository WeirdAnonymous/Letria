import { describe, expect, it } from "vitest";
import { createEmptyLibrary } from "@/lib/studio-data";
import { moveChapter, transferCreativeText, type CreativeTransfer } from "@/lib/creative-transfer";
import { editorialChecklist } from "@/lib/editorial";

const input: CreativeTransfer = { id: "novo", title: "Rascunho", content: "Texto do autor", source: "Ateliê",
  workId: "", destination: "chapter", createdAt: "2026-12-13T00:00:00Z" };

describe("Controle do conteúdo entre áreas", () => {
  it("adiciona um capítulo sem substituir o manuscrito existente", () => {
    const original = createEmptyLibrary();
    const next = transferCreativeText(original, { ...input, workId: original.activeWorkId });
    expect(next.works[0]?.chapters).toHaveLength(2);
    expect(next.works[0]?.chapters[0]).toEqual(original.works[0]?.chapters[0]);
    expect(next.works[0]?.chapters[1]?.content).toBe("Texto do autor");
    expect(original.works[0]?.chapters).toHaveLength(1);
  });
  it("uma cena enviada continua como rascunho e não altera capítulos", () => {
    const original = createEmptyLibrary();
    const next = transferCreativeText(original, { ...input, workId: original.activeWorkId, destination: "scene" });
    expect(next.works[0]?.scenes[0]?.summary).toBe("Texto do autor");
    expect(next.works[0]?.scenes[0]?.chapterId).toBe("");
    expect(next.works[0]?.chapters).toEqual(original.works[0]?.chapters);
  });
  it("guarda a origem e o vínculo na Biblioteca sem apagar referências", () => {
    const original = createEmptyLibrary();
    const once = transferCreativeText(original, { ...input, destination: "library" });
    const next = transferCreativeText(once, { ...input, id: "segundo", workId: original.activeWorkId, destination: "library" });
    expect(next.libraryItems).toHaveLength(2);
    expect(next.libraryItems[0]?.description).toBe("Origem: Ateliê\n\nTexto do autor");
    expect(next.libraryItems[0]?.workId).toBe(original.activeWorkId);
    expect(next.libraryItems[1]?.workId).toBeNull();
  });
  it("recusa um destino inexistente em vez de perder o texto", () => {
    expect(() => transferCreativeText(createEmptyLibrary(), { ...input, workId: "inexistente" })).toThrow();
  });
  it("reordena capítulos preservando textos e IDs usados pelas cenas", () => {
    const original = [{ id: "a", content: "Primeiro" }, { id: "b", content: "Segundo" }];
    expect(moveChapter(original, "b", -1)).toEqual([original[1], original[0]]);
    expect(original[0]?.id).toBe("a");
    expect(moveChapter(original, "a", -1)).toBe(original);
  });
  it("aponta capítulos vazios antes da preparação final", () => {
    const work = createEmptyLibrary().works[0];
    if (!work) throw new Error("Obra de teste não criada");
    expect(editorialChecklist(work)).toEqual(["Capítulo 1: ainda está vazio."]);
    expect(editorialChecklist({ ...work, chapters: [{ id: "a", title: "Início", content: "Texto pronto" }] })).toEqual([]);
  });
});