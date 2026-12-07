/** Mapa de conhecimento / relacionamentos derivado das fichas e cenas da obra. */

export type KnowledgeNode = {
  id: string;
  label: string;
  kind: "character" | "place" | "scene" | "event" | "other";
};

export type KnowledgeEdge = {
  id: string;
  from: string;
  to: string;
  label: string;
};

export type KnowledgeMap = {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
};

function normalizeName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Monta um grafo simples a partir de personagens (campo relationships),
 * cenas (personagens envolvidos) e notas de universo/cronologia.
 */
export function buildKnowledgeMap(work: {
  characters: {
    id: string;
    name: string;
    role?: string;
    relationships?: string;
  }[];
  world?: { id: string; title: string; content: string }[];
  timeline?: { id: string; title: string; description: string }[];
  scenes?: {
    id: string;
    title: string;
    summary?: string;
    characters?: string;
    notes?: string;
  }[];
}): KnowledgeMap {
  const nodes = new Map<string, KnowledgeNode>();
  const edges: KnowledgeEdge[] = [];
  const nameToId = new Map<string, string>();

  const ensureNode = (id: string, label: string, kind: KnowledgeNode["kind"]) => {
    if (!nodes.has(id)) nodes.set(id, { id, label, kind });
    return id;
  };

  for (const c of work.characters) {
    const id = c.id;
    ensureNode(id, c.name || "Sem nome", "character");
    if (c.name.trim()) nameToId.set(normalizeName(c.name), id);
  }

  // Relações textuais: "Azumi: irmã de Nagisa; rival de Sora"
  for (const c of work.characters) {
    const text = (c.relationships || "").trim();
    if (!text) continue;
    const parts = text.split(/[;\n•|/]+/).map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      // tenta achar outro personagem mencionado
      for (const other of work.characters) {
        if (other.id === c.id) continue;
        const n = other.name.trim();
        if (n.length >= 2 && part.toLowerCase().includes(n.toLowerCase())) {
          edges.push({
            id: `${c.id}->${other.id}-${edges.length}`,
            from: c.id,
            to: other.id,
            label: part.length > 60 ? part.slice(0, 57) + "…" : part,
          });
        }
      }
    }
  }

  for (const scene of work.scenes ?? []) {
    const sceneId = ensureNode(scene.id, scene.title || "Cena", "scene");
    const involved = (scene.characters || "")
      .split(/[,;/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const name of involved) {
      let target = nameToId.get(normalizeName(name));
      if (!target) {
        // personagem só citado na cena
        target = ensureNode(`name:${normalizeName(name)}`, name, "character");
        nameToId.set(normalizeName(name), target);
      }
      edges.push({
        id: `${sceneId}->${target}`,
        from: sceneId,
        to: target,
        label: "aparece em",
      });
    }
  }

  for (const note of work.world ?? []) {
    if (!note.title.trim()) continue;
    ensureNode(note.id, note.title, "place");
  }

  for (const event of work.timeline ?? []) {
    if (!event.title.trim()) continue;
    ensureNode(event.id, event.title, "event");
  }

  return {
    nodes: [...nodes.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR")),
    edges,
  };
}
