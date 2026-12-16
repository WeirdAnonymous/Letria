import type { StudioLibrary, StudioLibraryItem } from "./studio-data";

/** Add legacy references without overwriting current items or removing the original source. */
export function mergeLegacyReferences(library: StudioLibrary, raw: unknown): StudioLibrary {
  if (!Array.isArray(raw)) return library;
  const known = new Set(library.libraryItems.map((i) => i.id));
  const added: StudioLibraryItem[] = [];
  for (const [index, value] of raw.entries()) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const row = value as Record<string, unknown>;
    const title = typeof row["title"] === "string" ? row["title"].trim() : "";
    if (!title) continue;
    const id = typeof row["id"] === "string" && row["id"] ? row["id"] : `legacy-reference-${index}`;
    if (known.has(id)) continue;
    const category = row["category"];
    const work = library.works.find((w) => w.title === row["work"]);
    added.push({
      id, title,
      description: typeof row["description"] === "string" ? row["description"] : "",
      category: category === "Ideia" || category === "Personagem" || category === "Pesquisa" ? category : "Referência",
      workId: work?.id ?? null,
      url: typeof row["url"] === "string" ? row["url"] : "",
      createdAt: typeof row["createdAt"] === "string" ? row["createdAt"] : "",
    });
    known.add(id);
  }
  return added.length ? { ...library, libraryItems: [...library.libraryItems, ...added] } : library;
}
