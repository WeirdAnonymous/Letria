import { describe, expect, it } from "vitest";
import {
  CHAT_HISTORY_CHAR_BUDGET,
  CHAT_HISTORY_MAX_MESSAGES,
  MEMORY_CHAR_BUDGET,
} from "@/lib/ai/lia-context";
import { MAX_INPUT_CHARS } from "@/lib/local-data";
import { estimateCreditCost, normalizePlanId, PLANS } from "@/lib/plans";

describe("etapa 1: capacidades ampliadas, planos e estimativa de créditos", () => {
  it("elevou os orçamentos base de contexto e memória", () => {
    expect(CHAT_HISTORY_MAX_MESSAGES).toBeGreaterThanOrEqual(240);
    expect(CHAT_HISTORY_CHAR_BUDGET).toBeGreaterThanOrEqual(640_000);
    expect(MEMORY_CHAR_BUDGET).toBeGreaterThanOrEqual(480_000);
    expect(MAX_INPUT_CHARS).toBeGreaterThanOrEqual(400_000);
  });

  it("configura os planos Livre, Essencial, Criador e Studio com compatibilidade legada", () => {
    expect(PLANS.livre.monthlyPriceBrl).toBe(0);
    expect(PLANS.essencial.monthlyCredits).toBe(300);
    expect(PLANS.criador.monthlyCredits).toBe(1000);
    expect(PLANS.studio.plannedOnly).toBe(true);
    expect(normalizePlanId("free")).toBe("livre");
    expect(normalizePlanId("plus")).toBe("criador");
    expect(normalizePlanId("pro")).toBe("studio");
  });

  it("estima custo relativo de créditos Lia de forma transparente", () => {
    expect(estimateCreditCost({ kind: "chat", inputChars: 500 }).tier).toBe("Baixo");
    expect(estimateCreditCost({ kind: "tool", inputChars: 45_000 }).tier).toBe("Médio");
    expect(
      estimateCreditCost({ kind: "chat", inputChars: 120_000, heavyAnalysis: true }).tier,
    ).toBe("Alto");
  });
});
