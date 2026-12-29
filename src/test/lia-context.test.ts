import { describe, expect, it } from "vitest";
import { CHAT_HISTORY_MAX_MESSAGES, detectIntent, fitHistory } from "@/lib/ai/lia-context";
import { selectRelevant, projectMemoryPrompt } from "@/lib/ai/lia-memory";
import { buildChatPrompt } from "@/lib/ai";

const msg = (role: "user" | "assistant", content: string) => ({ role, content });

describe("estratégia de contexto", () => {
  it("identifica pedidos para criar uma obra completa", () => {
    expect(detectIntent("Cria um romance inteiro do zero com fantasia e mistério.")).toBe("criar_obra");
  });
  it("respeita o máximo de mensagens", () => {
    const many = Array.from({ length: 200 }, (_, i) => msg(i % 2 ? "assistant" : "user", `m${i}`));
    expect(fitHistory(many).messages.length).toBeLessThanOrEqual(CHAT_HISTORY_MAX_MESSAGES);
  });
  it("corta pelo orçamento mantendo as mais novas e começando pelo autor", () => {
    const list = [
      msg("user", "a".repeat(50)),
      msg("assistant", "b".repeat(50)),
      msg("user", "c".repeat(50)),
    ];
    const { messages, dropped } = fitHistory(list, 120);
    expect(messages.map((m) => m.content[0])).toEqual(["c"]);
    expect(dropped).toBe(2);
  });
  it("nunca descarta a última mensagem, mesmo grande", () => {
    expect(fitHistory([msg("user", "x".repeat(500))], 10).messages).toHaveLength(1);
  });
  it("avisa a Lia quando mensagens antigas ficaram de fora", () => {
    const many = Array.from({ length: 130 }, (_, i) => msg(i % 2 ? "assistant" : "user", `m${i}`));
    expect(buildChatPrompt({ mode: "escritor", messages: many }).system).toContain(
      "Resumo da história até agora",
    );
  });
  it("instrui a Lia a aproveitar todos os detalhes já fornecidos antes de perguntar", () => {
    const prompt = buildChatPrompt({
      mode: "escritor",
      messages: [msg("user", "A personagem tem 17 anos e a festa acontece antes da aposta.")],
    });
    expect(prompt.system).toContain("Não pergunte novamente algo que já foi respondido");
    expect(prompt.system).toContain("Monte a sequência temporal");
  });
  it("define a Lia como escritora autônoma e assistente, com alternância entre papéis", () => {
    const prompt = buildChatPrompt({
      mode: "escritor",
      messages: [msg("user", "Inventa um romance e escreve por conta própria.")],
    });
    expect(prompt.system).toContain("COMO ESCRITORA AUTÔNOMA");
    expect(prompt.system).toContain("COMO ASSISTENTE DO AUTOR");
    expect(prompt.system).toContain("ALTERNÂNCIA NATURAL");
    expect(prompt.system).toContain("Não substitua a tarefa por uma lista do que você poderia fazer");
  });
});

describe("identificação do tipo de pedido", () => {
  it.each([
    ["Oi Lia, tudo bem?", "conversar"],
    ["Escreva a cena em que Ana encontra o irmão", "cena"],
    ["Revise este parágrafo pra mim", "revisar"],
    ["Vamos planejar os capítulos do segundo ato", "planejar"],
    ["Na verdade ela tem olhos verdes, anote isso", "alterar_projeto"],
  ])("%s → %s", (text, intent) => {
    expect(detectIntent(text)).toBe(intent);
  });
});

describe("memória em camadas", () => {
  it("inclui o resumo progressivo no prompt", () => {
    const prompt = projectMemoryPrompt({ summary: "Capítulo 1: Ana foge." });
    expect(prompt).toContain("Resumo da história até agora");
    expect(prompt).toContain("Ana foge");
  });
  it("prioriza as fichas dos personagens citados quando a memória é grande", () => {
    const fichas = ["Ana: guerreira", "Bruno: " + "x".repeat(300), "Carla: espiã"].join("\n\n");
    const out = selectRelevant(fichas, "cena com Carla e Ana", 60);
    expect(out).toContain("Carla");
    expect(out).toContain("Ana");
    expect(out).not.toContain("Bruno");
  });

  it("dá prioridade a termos raros e nomes presentes no conteúdo dos blocos", () => {
    const memory = [
      "Visão geral: a cidade tem ruas antigas e vários bairros.",
      "Hana Tachibana: conhece o segredo da família e protege a protagonista.",
      "Rotina: a protagonista trabalha durante a semana.",
    ].join("\n\n");
    const out = selectRelevant(memory, "O que Hana Tachibana sabe sobre o segredo?", 110);
    expect(out).toContain("Hana Tachibana");
    expect(out).toContain("segredo da família");
    expect(out).not.toContain("Rotina");
  });

  it("mantém a ordem original dos trechos selecionados", () => {
    const memory = [
      "Kaito: lidera o grupo.",
      "Azumi: conhece o segredo.",
      "Kaito e Azumi: compartilham uma história antiga.",
    ].join("\n\n");
    const out = selectRelevant(memory, "Kaito Azumi segredo", 120);
    expect(out.indexOf("Kaito:")).toBeLessThan(out.indexOf("Azumi:"));
  });

  it("não devolve memória vazia quando um único bloco ultrapassa o orçamento", () => {
    const out = selectRelevant("Hana: " + "x".repeat(200), "Hana", 40);
    expect(out).toContain("Hana");
    expect(out.length).toBeLessThanOrEqual(40);
  });
});
