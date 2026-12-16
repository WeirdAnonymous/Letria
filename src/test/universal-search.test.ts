import { describe, expect, it } from "vitest";
import { universalSearch } from "@/lib/universal-search";
import { createEmptyLibrary } from "@/lib/studio-data";
import { createProject } from "@/lib/local-data";

function data() {
  const studio = createEmptyLibrary();
  const work = studio.works[0];
  if (!work) throw new Error("Fixture sem obra");
  work.title = "A Casa do Rio";
  work.chapters = [{ id: "c1", title: "Chegada", content: "João abriu a porta e viu o rio." }];
  work.characters = [{ id: "p1", name: "Marina", age: "30", role: "protagonista", appearance: "", personality: "teimosa", description: "", relationships: "", secrets: "Conhece o segredo do farol" }];
  studio.libraryItems = [
    { id: "m1", title: "Fotos do farol", description: "referência visual", category: "Referência", workId: work.id, url: "", createdAt: "" },
    { id: "m2", title: "Farol apagado", description: "removido", category: "Ideia", workId: null, url: "", createdAt: "", deletedAt: "2026-01-01" },
  ];
  const project = createProject();
  project.title = "Conversa sobre o farol";
  project.memory.continuity = "Marina descobre o segredo do farol no capítulo 3.";
  return { studio, projects: [project], drafts: [] };
}

describe("busca universal", () => {
  it("encontra ignorando acentos e indica a obra de origem", () => {
    const hits = universalSearch(data(), "joao")
    expect(hits[0]?.kind).toBe("Capítulo");
    expect(hits[0]?.origin).toBe("Obra: A Casa do Rio");
  });

  it("procura em Estúdio, Biblioteca e memória da Lia ao mesmo tempo", () => {
    const areas = new Set(universalSearch(data(), "farol").map((h) => h.area));
    expect(areas).toEqual(new Set(["estudio", "biblioteca", "memoria", "conversa"]));
  });

  it("não mostra materiais removidos da Biblioteca", () => {
    expect(universalSearch(data(), "apagado")).toHaveLength(0);
  });

  it("exige todas as palavras da busca", () => {
    expect(universalSearch(data(), "Marina dragão")).toHaveLength(0);
  });

  it("localiza experimentos e documentos com destino para a versão correta", () => {
    const base = { id: "experimento", title: "Farol imaginário", tool: "atelier", text: "Farol secreto", instructions: "blank", output: "", savedAt: "2026-12-13T00:00:00Z" };
    const hits = universalSearch({ ...data(), drafts: [base, { ...base, id: "documento", tool: "write" }] }, "imaginário");
    expect(hits.map((hit) => [hit.area, hit.draftId])).toEqual([["atelie", "experimento"], ["write", "documento"]]);
  });
});
