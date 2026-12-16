import { beforeEach, describe, expect, it, vi } from "vitest";
import { mergeLegacyReferences } from "@/lib/library-migration";
import { createEmptyLibrary } from "@/lib/studio-data";

vi.mock("@/lib/idb-store", () => ({ idbGet: vi.fn(), idbSet: vi.fn(), idbClearAll: vi.fn() }));

beforeEach(() => { vi.resetModules(); localStorage.clear(); });

describe("proteção de dados locais", () => {
  it("preserva a cópia original quando uma gravação IndexedDB falha", async () => {
    const store = await import("@/lib/idb-store");
    vi.mocked(store.idbGet).mockResolvedValue(undefined);
    vi.mocked(store.idbSet).mockResolvedValue(false);
    const original = JSON.stringify({ title: "Obra existente", chapters: [{ id: "cap", title: "Início", content: "Meu manuscrito" }] });
    localStorage.setItem("letria.studio.v1", original);
    const { hydrateLocalData, readStudio } = await import("@/lib/local-data");
    expect(await hydrateLocalData()).toBe(false);
    expect(localStorage.getItem("letria.studio.v1")).toBe(original);
    expect(readStudio().works[0]?.chapters[0]?.content).toBe("Meu manuscrito");
  });

  it("migra referências sem sobrescrever materiais atuais nem duplicar", () => {
    const base = createEmptyLibrary();
    const item = { id: "existing", title: "Material atual", description: "", category: "Ideia" as const, workId: null, url: "", createdAt: "" };
    base.libraryItems = [item];
    const legacy = [{ id: "existing", title: "Antigo" }, { id: "legacy", title: "Referência antiga", work: base.works[0]?.title }];
    const merged = mergeLegacyReferences(base, legacy);
    expect(merged.libraryItems[0]).toEqual(item);
    expect(merged.libraryItems[1]?.workId).toBe(base.activeWorkId);
    expect(mergeLegacyReferences(merged, legacy).libraryItems).toHaveLength(2);
    expect(base.libraryItems).toHaveLength(1);
  });
});
