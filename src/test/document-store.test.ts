import { describe, expect, it } from "vitest";
import { rankDocumentExcerpts } from "@/lib/document-store";

describe("consulta de documentos da Biblioteca", () => {
  it("recupera trechos relacionados à pergunta sem exigir um limite total de caracteres", () => {
    const text = [
      "A cidade ficava perto do mar e tinha ruas estreitas.",
      "A personagem principal se chamava Marina e trabalhava no arquivo histórico.",
      "O arquivo histórico guardava cartas antigas sobre a fundação da cidade.",
    ].join(" ".repeat(500));

    const excerpts = rankDocumentExcerpts(text, "Marina arquivo histórico");
    expect(excerpts.length).toBeGreaterThan(0);
    expect(excerpts.join(" ")).toContain("Marina");
    expect(excerpts.join(" ")).toContain("arquivo histórico");
  });

  it("não inventa trechos quando a pergunta não tem correspondências", () => {
    expect(rankDocumentExcerpts("Uma história sobre uma cidade.", "fotossíntese mitocôndria")).toEqual([]);
  });
});
