import { describe, expect, it } from "vitest";
import { bookWorkflowGuidance } from "@/lib/ai/book-workflow";
import { buildChatPrompt } from "@/lib/ai";

describe("produção autônoma de livros", () => {
  it("ativa o fluxo para pedidos de criação de obra", () => {
    const guidance = bookWorkflowGuidance("escritor", "criar_obra", "Cria um romance inteiro.");
    expect(guidance).toContain("EXECUTE, NÃO APENAS PLANEJE");
    expect(guidance).toContain("ESCREVA EM ENTREGAS SEQUENCIAIS");
    expect(guidance).toContain("CHECKPOINT DE PRODUÇÃO");
    expect(guidance).toContain("RETOMADA SEM RECOMEÇAR");
    expect(guidance).toContain("PERSISTÊNCIA HONESTA");
  });

  it("não força o fluxo de livro em uma conversa comum", () => {
    expect(bookWorkflowGuidance("assistente", "conversar", "Oi, tudo bem?")).toBe("");
  });

  it("injeta o protocolo no prompt quando o autor delega a criação", () => {
    const prompt = buildChatPrompt({
      mode: "escritor",
      messages: [{ role: "user", content: "Quero um livro de fantasia, inventa o resto." }],
    });
    expect(prompt.intent).toBe("criar_obra");
    expect(prompt.system).toContain("BÍBLIA DE CONTINUIDADE");
    expect(prompt.system).toContain("AUTORREVISÃO SILENCIOSA");
  });
});
