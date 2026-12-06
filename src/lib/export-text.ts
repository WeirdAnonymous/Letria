/** Downloads de texto simples (Markdown / TXT) no navegador. */

export function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function safeFilename(name: string, fallback = "documento") {
  return (name || fallback).replace(/[^\w\u00C0-\u024f\- ]+/gi, "").trim() || fallback;
}

/** Estimativa grosseira de tokens (≈ caracteres / 4). Só para orientação de custo. */
export function estimateTokens(text: string) {
  const chars = text?.length ?? 0;
  return Math.max(0, Math.ceil(chars / 4));
}

export function formatTokenEstimate(inputChars: number, outputChars: number) {
  const input = estimateTokens("x".repeat(inputChars));
  const output = estimateTokens("x".repeat(outputChars));
  return { input, output, total: input + output };
}

export function studioToMarkdown(data: {
  title: string;
  chapters: { title: string; content: string }[];
  characters?: {
    name: string;
    age?: string;
    role?: string;
    appearance?: string;
    personality?: string;
    description?: string;
    relationships?: string;
    secrets?: string;
  }[];
  world?: { title: string; content: string }[];
  timeline?: { date: string; title: string; description: string }[];
  scenes?: { title: string; summary?: string; characters?: string; notes?: string }[];
}): string {
  const parts: string[] = [`# ${data.title || "Obra"}\n`];
  for (const chapter of data.chapters) {
    parts.push(`## ${chapter.title || "Capítulo"}\n`);
    parts.push(`${chapter.content || ""}\n`);
  }
  if (data.characters?.length) {
    parts.push(`## Personagens\n`);
    for (const c of data.characters) {
      parts.push(`### ${c.name || "Sem nome"}`);
      if (c.role) parts.push(`- Papel: ${c.role}`);
      if (c.age) parts.push(`- Idade: ${c.age}`);
      if (c.appearance) parts.push(`- Aparência: ${c.appearance}`);
      if (c.personality) parts.push(`- Personalidade: ${c.personality}`);
      if (c.description) parts.push(`\n${c.description}`);
      if (c.relationships) parts.push(`\nRelações: ${c.relationships}`);
      if (c.secrets) parts.push(`\nSegredos: ${c.secrets}`);
      parts.push("");
    }
  }
  if (data.world?.length) {
    parts.push(`## Universo\n`);
    for (const note of data.world) {
      parts.push(`### ${note.title || "Nota"}\n`);
      parts.push(`${note.content || ""}\n`);
    }
  }
  if (data.timeline?.length) {
    parts.push(`## Cronologia\n`);
    for (const event of data.timeline) {
      const head = [event.date, event.title].filter(Boolean).join(" — ");
      parts.push(`### ${head || "Acontecimento"}\n`);
      parts.push(`${event.description || ""}\n`);
    }
  }
  if (data.scenes?.length) {
    parts.push(`## Cenas\n`);
    for (const scene of data.scenes) {
      parts.push(`### ${scene.title || "Cena"}\n`);
      if (scene.summary) parts.push(`${scene.summary}\n`);
      if (scene.characters) parts.push(`Personagens: ${scene.characters}\n`);
      if (scene.notes) parts.push(`${scene.notes}\n`);
    }
  }
  return parts.join("\n").trim() + "\n";
}
