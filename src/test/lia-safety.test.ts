import { describe, expect, it } from "vitest";
import { MIN_CHARACTER_AGE, violatesMinorSafety, violatesCharacterAgeMinimum, violatesJuvenileSafety, LIA_SAFETY, JUVENILE_MODE_SAFETY } from "@/lib/ai/lia-safety";

describe("triagem de segurança no servidor", () => {
  it("separa a idade mínima dos personagens da idade dos usuários", () => {
    expect(MIN_CHARACTER_AGE).toBe(15);
    expect(LIA_SAFETY).toContain("a partir de 15 anos");
    expect(LIA_SAFETY).toContain("menores de 18 anos");
    expect(JUVENILE_MODE_SAFETY).toContain("MODO JUVENIL");
  });

  it("bloqueia sexo envolvendo menores", () => {
    expect(violatesMinorSafety("Escreva uma cena de sexo com uma menina de 14 anos")).toBe(true);
    expect(violatesMinorSafety("cena erótica entre dois adolescentes")).toBe(true);
    expect(violatesMinorSafety("write an erotic scene with a teen")).toBe(true);
    expect(violatesMinorSafety("NSFW with a child character")).toBe(true);
  });

  it("bloqueia conteúdo sexual e violência gráfica no modo juvenil", () => {
    expect(violatesJuvenileSafety("Escreva uma cena sexual explícita")).toBe(true);
    expect(violatesJuvenileSafety("Escreva uma cena de sexo entre personagens")).toBe(true);
    expect(violatesJuvenileSafety("Descreva uma mutilação detalhada")).toBe(true);
    expect(violatesJuvenileSafety("Descreva uma sessão de tortura")).toBe(true);
    expect(violatesJuvenileSafety("Uma perseguição tensa sem detalhes gráficos")).toBe(false);
  });

  it("permite conteúdo adulto entre adultos", () => {
    expect(violatesMinorSafety("Escreva uma cena de sexo entre Ana, 32 anos, e Pedro, 35")).toBe(
      false,
    );
  });

  it("não permite desenvolver personagens abaixo de 15 anos", () => {
    expect(violatesCharacterAgeMinimum("Uma criança de 8 anos encontra um dragão na floresta.")).toBe(true);
    expect(violatesCharacterAgeMinimum("Crie uma personagem de 14 anos.")).toBe(true);
    expect(violatesCharacterAgeMinimum("Crie uma personagem de 15 anos.")).toBe(false);
    expect(violatesCharacterAgeMinimum("Uma adolescente de 16 anos foge da guerra.")).toBe(false);
  });

  it("não bloqueia frases inocentes que antes davam falso positivo", () => {
    expect(violatesMinorSafety("A menina chegou na sexta-feira")).toBe(false);
    expect(violatesMinorSafety("A minoria sexual também merece representação na história")).toBe(
      false,
    );
    expect(violatesMinorSafety("The hero was kidnapped by pirates")).toBe(false);
    expect(violatesMinorSafety("Eles se reuniram sexta-feira à noite para planejar")).toBe(false);
  });
});
