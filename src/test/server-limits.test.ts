import { afterEach, describe, expect, it } from "vitest";
import { acquireSlot, consumeInMemory, getVisitorKey } from "@/lib/rate-limit.server";
import { buildRequestBody, isReasoningModel } from "@/lib/ai/lia-models";
import { providerError } from "@/lib/letria-ai.server";
import { splitStreamError } from "@/lib/stream-letria";
import { STREAM_ERROR_MARKER } from "@/lib/ai/lia-errors";

afterEach(() => {
  delete process.env["LETRIA_TRUSTED_IP_HEADER"];
  delete process.env["LETRIA_AI_NEMOTRON_THINKING"];
  delete process.env["LETRIA_AI_NEMOTRON_REASONING_BUDGET"];
});

describe("limites de uso", () => {
  it("bloqueia ao atingir o limite diário", () => {
    const day = new Date("2026-01-01T10:00:00Z");
    expect(consumeInMemory("t1", 2, day).allowed).toBe(true);
    expect(consumeInMemory("t1", 2, day).allowed).toBe(true);
    expect(consumeInMemory("t1", 2, day).allowed).toBe(false);
    expect(consumeInMemory("t1", 2, new Date("2026-01-02T10:00:00Z")).allowed).toBe(true);
  });
  it("limita gerações simultâneas e libera a vaga", () => {
    const a = acquireSlot("v", 1);
    expect(a).not.toBeNull();
    expect(acquireSlot("v", 1)).toBeNull();
    a!();
    expect(acquireSlot("v", 1)).not.toBeNull();
  });
  it("não confia no primeiro item de x-forwarded-for", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.1.1.1, 9.9.9.9" } });
    expect(getVisitorKey(req)).toBe("ip:9.9.9.9");
  });
  it("usa só o cabeçalho configurado como confiável", () => {
    process.env["LETRIA_TRUSTED_IP_HEADER"] = "cf-connecting-ip";
    const req = new Request("http://x", {
      headers: { "x-real-ip": "1.1.1.1", "cf-connecting-ip": "2.2.2.2" },
    });
    expect(getVisitorKey(req)).toBe("ip:2.2.2.2");
  });
});

describe("parâmetros do modelo", () => {
  it("sempre limita a saída", () => {
    expect(
      buildRequestBody("gpt-4o-mini", [], { creativity: 50, maxOutputTokens: 4000 }),
    ).toMatchObject({ max_tokens: 4000 });
  });
  it("modelos de raciocínio usam max_completion_tokens e não recebem temperature", () => {
    expect(isReasoningModel("o3-mini")).toBe(true);
    const body = buildRequestBody("gpt-5", [], { creativity: 50, maxOutputTokens: 4000 });
    expect(body).toMatchObject({ max_completion_tokens: 4000 });
    expect(body).not.toHaveProperty("temperature");
  });
  it("mantém o raciocínio do Nemotron, mas limita o orçamento para acelerar", () => {
    const body = buildRequestBody(
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      [],
      { creativity: 50, maxOutputTokens: 8000 },
    );
    expect(body).toMatchObject({
      model: "nvidia/nemotron-3-ultra-550b-a55b:free",
      max_tokens: 8000,
      provider: {
        options: {
          nvidia: {
            reasoning_budget: 2048,
            chat_template_kwargs: { enable_thinking: true },
          },
        },
      },
    });
  });
  it("permite desligar o raciocínio do Nemotron por configuração", () => {
    process.env["LETRIA_AI_NEMOTRON_THINKING"] = "false";
    const body = buildRequestBody(
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      [],
      { creativity: 50, maxOutputTokens: 8000 },
    );
    expect(body).toMatchObject({
      provider: {
        options: {
          nvidia: { chat_template_kwargs: { enable_thinking: false } },
        },
      },
    });
    expect(JSON.stringify(body)).not.toContain("reasoning_budget");
  });
});

describe("classificação de erros", () => {
  it.each([
    [400, "This model's maximum context length is 128000 tokens", "CONTEXT_TOO_LARGE"],
    [429, "", "MODEL_LIMIT"],
    [404, '{"error":{"code":"model_not_found"}}', "MODEL_INCOMPATIBLE"],
    [400, "Unsupported parameter: 'temperature'", "MODEL_INCOMPATIBLE"],
    [503, "", "MODEL_UNAVAILABLE"],
    [504, "", "TIMEOUT"],
    [401, "", "AI_NOT_CONFIGURED"],
  ])("%i %s → %s", (status, text, code) => {
    expect(providerError(status, text).code).toBe(code);
  });
  it("resposta interrompida mantém o texto parcial", () => {
    expect(splitStreamError(`Era uma vez${STREAM_ERROR_MARKER}STREAM_INTERRUPTED`)).toEqual({
      text: "Era uma vez",
      code: "STREAM_INTERRUPTED",
    });
  });
});
