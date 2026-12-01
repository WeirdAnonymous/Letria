import { describe, expect, it } from "vitest";
import { batchText, pendingBatches, parseMemoryResponse } from "@/lib/ai/memory-update";
import { EMPTY_MEMORY, type StoredMessage } from "@/lib/local-data";

const m = (id: string, content: string, role: "user" | "assistant" = "user"): StoredMessage =>
  ({ id, role, content }) as StoredMessage;

describe("atualização progressiva da memória", () => {
  it("processa só o que veio depois do cursor", () => {
    const batches = pendingBatches([m("1", "a"), m("2", "b"), m("3", "c")], "2", 1000);
    expect(batches.flat().map((x) => x.id)).toEqual(["3"]);
  });
  it("divide conversas longas em lotes em vez de cortar", () => {
    const list = Array.from({ length: 100 }, (_, i) => m(String(i), "x".repeat(90)));
    const batches = pendingBatches(list, undefined, 1000);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.flat()).toHaveLength(100);
  });
  it("ignora mensagens com erro", () => {
    const list = [m("1", "ok"), { ...m("2", "falhou"), error: "x" } as StoredMessage];
    expect(
      pendingBatches(list, undefined, 1000)
        .flat()
        .map((x) => x.id),
    ).toEqual(["1"]);
  });
  it("mantém campos que a Lia não devolveu", () => {
    const previous = { ...EMPTY_MEMORY, world: "Reino de Aster" };
    const next = parseMemoryResponse('```json\n{"summary":"Ana fugiu"}\n```', previous);
    expect(next.world).toBe("Reino de Aster");
    expect(next.summary).toBe("Ana fugiu");
  });
  it("recusa resposta sem JSON", () => {
    expect(() => parseMemoryResponse("não sei", EMPTY_MEMORY)).toThrow();
  });
  it("cursor apagado não reprocessa a conversa inteira", () => {
    const list = Array.from({ length: 100 }, (_, i) => m(String(i), "x".repeat(90)));
    const batches = pendingBatches(list, "sumiu", 1000);
    expect(batches).toHaveLength(1);
    expect(batches[0]?.at(-1)?.id).toBe("99");
  });
  it("memória grande não faz o pedido passar do limite", () => {
    const memory = { ...EMPTY_MEMORY, world: "w".repeat(50_000), characters: "c".repeat(50_000) };
    const list = Array.from({ length: 50 }, (_, i) => m(String(i), "x".repeat(200)));
    for (const batch of pendingBatches(list, undefined, 5000, memory)) {
      expect(batchText(memory, batch, 5000).length).toBeLessThanOrEqual(5000);
    }
  });
});
