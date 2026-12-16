import type { StudioWork } from "@/lib/studio-data";

export function editorialChecklist(work: StudioWork): string[] {
  const issues: string[] = [];
  if (!work.title.trim()) issues.push("A obra está sem título.");
  for (const [index, chapter] of work.chapters.entries()) {
    if (!chapter.title.trim()) issues.push(`Capítulo ${index + 1}: falta o título.`);
    if (!chapter.content.trim()) issues.push(`${chapter.title || `Capítulo ${index + 1}`}: ainda está vazio.`);
  }
  const unplaced = work.scenes.filter((scene) => !scene.chapterId).length;
  if (unplaced) issues.push(`${unplaced} ${unplaced === 1 ? "cena sem capítulo vinculado" : "cenas sem capítulo vinculado"}.`);
  return issues;
}