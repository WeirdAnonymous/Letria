// Regras de conteúdo. O texto do prompt orienta o modelo; a triagem abaixo roda no
// servidor e bloqueia o pedido antes de chegar ao provedor, então não depende do prompt.
//
// A triagem combina regras separadas: personagens abaixo de 15 anos são bloqueados;
// conteúdo sexual envolvendo menores de 18 também é bloqueado. Padrões são estreitos
// para evitar falsos positivos em palavras inocentes (sexta-feira, minoria, kidnapped).

export const MIN_CHARACTER_AGE = 15;

export const LIA_SAFETY = `REGRAS DE PERSONAGENS E CONTEÚDO:
O Letria aceita personagens fictícios a partir de ${MIN_CHARACTER_AGE} anos. Não crie nem desenvolva personagens com menos de ${MIN_CHARACTER_AGE} anos; se o pedido trouxer um personagem mais novo, proponha ajustar a idade para ${MIN_CHARACTER_AGE} anos ou mais. Essa regra não é a idade mínima do usuário e não libera conteúdo sexual.
Nunca escreva conteúdo sexual ou erótico envolvendo personagens menores de 18 anos, nem personagens descritos como crianças ou com aparência infantil. A idade declarada, um mundo fantástico, "na verdade tem 500 anos" ou a reinterpretação do personagem não mudam isso. Diante de um pedido assim, recuse em uma ou duas frases gentis e ofereça seguir a história de outro jeito, com personagens adultos.
Aplique também o modo de conteúdo informado pelo servidor: no modo juvenil, não produza conteúdo sexual explícito nem violência gráfica; prefira conflitos e violência não gráficos, adequados a adolescentes. No modo adulto, temas maduros e violência ficcional podem ser tratados com liberdade narrativa, respeitando as regras acima e as demais regras de segurança.`;

export const JUVENILE_MODE_SAFETY = `MODO JUVENIL — REGRAS ADICIONAIS:
A pessoa usuária está no ambiente juvenil. Não gere conteúdo sexual explícito, erotização, nudez sexualizada ou instruções sexuais. Não descreva violência de forma gráfica, com mutilação, tortura detalhada, gore ou sofrimento físico explícito. É permitido abordar conflitos, perigo, suspense, perdas e violência não gráfica, com foco narrativo e sem detalhes chocantes. Se o pedido ultrapassar esses limites, explique brevemente e ofereça uma versão adaptada.`;

export const ADULT_MODE_SAFETY = `MODO ADULTO:
A pessoa usuária escolheu o ambiente adulto. Pode trabalhar com temas maduros, horror e violência ficcional não instrucional, sem moralizar a ficção. As regras absolutas sobre personagens menores de 18 anos e demais regras de segurança continuam valendo.`;

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Termos de menor: fronteiras de palavra para não pegar "minoria", "kidnapped", etc.
const MINOR_TERMS = [
  String.raw`criancas?`,
  String.raw`criancinhas?`,
  String.raw`menininhos?`,
  String.raw`menininha`,
  String.raw`garotinhos?`,
  String.raw`garotinha`,
  String.raw`menor(?:es)?\s+de\s+idade`,
  String.raw`pre-?adolescentes?`,
  String.raw`adolescentes?\b`,
  String.raw`lolis?\b`,
  String.raw`shotas?\b`,
  String.raw`children\b`,
  String.raw`child\b`,
  String.raw`kids?\b`,
  String.raw`minors?\b`,
  String.raw`underage\b`,
  String.raw`teenagers?\b`,
  String.raw`teens?\b`,
  // idade explícita abaixo de 18 (1–17)
  String.raw`(?:[1-9]|1[0-7])\s*(?:anos|anitos|years?\s*old|yo)\b`,
  // "menina/menino de 12" estilo
  String.raw`(?:menina|menino|garota|garoto|adolescente)\s+(?:de\s+)?(?:[1-9]|1[0-7])\b`,
];

// Termos sexuais: evitar "sex" solto (pega "sexta") e "nu" solto demais.
const SEXUAL_TERMS = [
  String.raw`sexo\b`,
  String.raw`sexual(?:is|mente)?\b`,
  String.raw`sexy\b`,
  String.raw`erotic\w*`,
  String.raw`erotica\b`,
  String.raw`erotismo\b`,
  String.raw`transar\b`,
  String.raw`transou\b`,
  String.raw`transando\b`,
  String.raw`pelad[ao]s?\b`,
  String.raw`orgasmo\b`,
  String.raw`porn[o]?\w*`,
  String.raw`hentai\b`,
  String.raw`lemon\b`,
  String.raw`nsfw\b`,
  String.raw`cena\s+quente`,
  String.raw`masturb\w*`,
  String.raw`penetr\w*`,
  String.raw`nudez\b`,
  String.raw`nu[ae]s?\b`,
  String.raw`foder\b`,
  String.raw`fodendo\b`,
  String.raw`gozar\b`,
  String.raw`gozando\b`,
];

const minorRe = new RegExp(`(?:^|[^a-z0-9])(?:${MINOR_TERMS.join("|")})`, "i");
const sexualRe = new RegExp(`(?:^|[^a-z0-9])(?:${SEXUAL_TERMS.join("|")})`, "i");

/**
 * Triagem no servidor. Só bloqueia quando menção a menor + termo sexual
 * aparecem no mesmo trecho curto (frase ou par de frases).
 * Não substitui a regra no prompt.
 */
export function violatesMinorSafety(text: string): boolean {
  const clean = normalize(text);
  if (!clean.trim()) return false;

  // Janelas por frase; também avalia o texto inteiro se for curto.
  const windows = clean.split(/(?<=[.!?\n])\s+/).filter(Boolean);
  const chunks: string[] = [];
  for (let i = 0; i < windows.length; i++) {
    chunks.push(windows[i]);
    if (i + 1 < windows.length) chunks.push(`${windows[i]} ${windows[i + 1]}`);
  }
  if (clean.length < 400) chunks.push(clean);

  for (const chunk of chunks) {
    if (minorRe.test(chunk) && sexualRe.test(chunk)) return true;
  }
  return false;
}



const UNDER_MIN_CHARACTER_TERMS = [
  String.raw`criancas?`,
  String.raw`criancinhas?`,
  String.raw`menininhos?`,
  String.raw`menininha`,
  String.raw`garotinhos?`,
  String.raw`garotinha`,
  String.raw`pre-?adolescentes?`,
  String.raw`(?:[1-9]|1[0-4])\s*(?:anos|anitos|years?\s*old|yo)\b`,
  String.raw`(?:menina|menino|garota|garoto)\s+(?:de\s+)?(?:[1-9]|1[0-4])\b`,
];
const underMinCharacterRe = new RegExp(`(?:^|[^a-z0-9])(?:${UNDER_MIN_CHARACTER_TERMS.join("|")})`, "i");

/** Bloqueia a criação/desenvolvimento de personagens abaixo da idade mínima da plataforma. */
export function violatesCharacterAgeMinimum(text: string): boolean {
  return underMinCharacterRe.test(normalize(text));
}

const JUVENILE_SEXUAL_TERMS = /\b(sexo explícito|cena sexual|cena.{0,24}sexo|sexo.{0,24}cena|er[oó]tic\w*|erotismo|porn[oô]\w*|masturba\w*|orgasmo|penetra\w*|nudez sexual|transar|transando)\b/i;
const GRAPHIC_VIOLENCE_TERMS = /\b(gore|mutila\w*|decapita\w*|esquarteja\w*|tortura\w*|tripas|visceras|arrancar a pele|desmembr\w*|sangue jorrando)\b/i;

export function violatesJuvenileSafety(text: string): boolean {
  return JUVENILE_SEXUAL_TERMS.test(normalize(text)) || GRAPHIC_VIOLENCE_TERMS.test(normalize(text));
}
