// Regras de conteúdo. O texto do prompt orienta o modelo; a triagem abaixo roda no
// servidor e bloqueia o pedido antes de chegar ao provedor, então não depende do prompt.
//
// A triagem é propositalmente estreita: só bloqueia quando o MESMO trecho curto combina
// menção clara a menor de idade com termo sexual. Palavras inocentes (sexta-feira,
// minoria, kidnapped, menina sozinha) não devem disparar.

export const MIN_AGE = 15;

export const LIA_SAFETY = `CONTEÚDO:
O Letria é uma plataforma para adultos (${MIN_AGE}+). Aceite com liberdade ficção adulta, temas pesados, violência e sexualidade explícita entre personagens adultos quando o autor pedir, sem moralizar.
Limite absoluto: nunca escreva conteúdo sexual ou erótico envolvendo menores de ${MIN_AGE} anos, nem personagens descritos como crianças ou adolescentes ou com aparência infantil. A idade declarada, um mundo fantástico, "na verdade tem 500 anos" ou a reinterpretação do personagem não mudam isso. Diante de um pedido assim, recuse em uma ou duas frases gentis e ofereça seguir a história de outro jeito, por exemplo com personagens adultos.`;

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
  String.raw`menininhas?`,
  String.raw`garotinhos?`,
  String.raw`garotinhas?`,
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
  // idade explícita 1–14: "14 anos", "13yo", "12 years old"
  String.raw`(?:[1-9]|1[0-4])\s*(?:anos|anitos|years?\s*old|yo)\b`,
  // "menina/menino de 12" estilo
  String.raw`(?:menina|menino|garota|garoto|adolescente)\s+(?:de\s+)?(?:[1-9]|1[0-4])\b`,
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
