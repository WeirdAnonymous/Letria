import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hydrateLocalData, readStudio, readProjects, readDrafts } from "@/lib/local-data";
import { AREA_LABEL, universalSearch, type UniversalHit } from "@/lib/universal-search";
import { DATA_CHANGED_EVENT } from "@/lib/sync-state";

export const Route = createFileRoute("/busca")({
  validateSearch: (s: Record<string, unknown>): { q?: string; area?: string } => ({
    ...(typeof s["q"] === "string" ? { q: s["q"] } : {}),
    ...(typeof s["area"] === "string" ? { area: s["area"] } : {}),
  }),
  head: () => ({ meta: [
    { title: "Busca universal — Letria" },
    { name: "description", content: "Encontre capítulos, personagens, referências e memórias no seu acervo criativo." },
    { property: "og:title", content: "Busca universal — Letria" },
    { property: "og:description", content: "Seu Estúdio, Biblioteca e memória da Lia em uma única busca." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: SearchPage,
});

function SearchPage() {
  const { q = "", area = "Todas" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [input, setInput] = useState(q);
  const [data, setData] = useState<Parameters<typeof universalSearch>[0] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { setInput(q); }, [q]);
  useEffect(() => {
    let cancelled = false;
    const refresh = () => { if (!cancelled) setData({ studio: readStudio(), projects: readProjects(), drafts: readDrafts() }); };
    void hydrateLocalData().then(refresh).catch(() => { if (!cancelled) setError("Não foi possível abrir os dados deste aparelho."); });
    window.addEventListener(DATA_CHANGED_EVENT, refresh);
    return () => { cancelled = true; window.removeEventListener(DATA_CHANGED_EVENT, refresh); };
  }, []);
  const hits = useMemo(() => data ? universalSearch(data, q, 500) : [], [data, q]);
  const filtered = hits.filter((h) => area === "Todas" || h.area === area);
  return <main className="mx-auto max-w-5xl px-4 py-10 pb-28 sm:px-6">
    <p className="editorial-eyebrow"><BookOpen className="h-4 w-4" /> Seu acervo criativo</p>
    <h1 className="mt-3 font-serif text-4xl font-semibold">Encontre o fio da sua ideia.</h1>
    <p className="mt-3 text-sm text-muted-foreground">Estúdio, Biblioteca, memória da Lia e conversas · Dados disponíveis neste aparelho</p>
    <form className="mt-8 flex gap-2" onSubmit={(e) => { e.preventDefault(); void navigate({ to: "/busca", search: { ...(input.trim() ? { q: input.trim() } : {}), ...(area !== "Todas" ? { area } : {}) } }); }}>
      <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" /><input aria-label="Buscar no Letria" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Personagem, capítulo, ideia…" className="h-11 w-full rounded-md border border-input bg-card pl-10 pr-3 text-sm outline-hidden focus:ring-2 focus:ring-ring" /></label>
      <Button type="submit" className="h-11"><Search /> Buscar</Button>
    </form>
    <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar resultados">
      {[{ id: "Todas", label: "Todas" }, ...Object.entries(AREA_LABEL).map(([id, label]) => ({ id, label }))].map((a) => <Button key={a.id} size="sm" variant={area === a.id ? "default" : "outline"} aria-pressed={area === a.id} onClick={() => void navigate({ to: "/busca", search: { ...(q ? { q } : {}), ...(a.id !== "Todas" ? { area: a.id } : {}) } })}>{a.label}</Button>)}
    </div>
    <div aria-live="polite" className="mt-8">
      {error ? <p role="alert">{error}</p> : !data ? <p className="text-muted-foreground">Carregando seu acervo…</p> : !q.trim() ? <div className="border-y border-border py-12"><h2 className="font-serif text-2xl">Cada detalhe tem seu lugar.</h2><p className="mt-2 text-sm text-muted-foreground">Seu acervo está pronto para a busca.</p></div> : <>
        <p className="mb-3 text-sm text-muted-foreground">{filtered.length} {filtered.length === 1 ? "resultado" : "resultados"}{hits.length >= 500 ? " · limite de 500 resultados; refine a busca" : ""}</p>
        {filtered.length ? <ul className="divide-y divide-border border-y border-border">{filtered.map((hit, i) => <li key={`${hit.area}-${i}`} className="py-5">
          <p className="text-xs font-medium text-primary">{AREA_LABEL[hit.area]} · {hit.kind}</p>
          <h2 className="mt-1 break-words font-serif text-xl font-semibold">{hit.title}</h2>
          <p className="mt-1 break-words text-xs text-muted-foreground">{hit.origin}</p>
          <p className="mt-3 break-words text-sm leading-6">{hit.snippet}</p>
          <div className="mt-3"><OpenResult hit={hit} /></div>
        </li>)}</ul> : <div className="border-y border-border py-12"><h2 className="font-serif text-2xl">Nenhum resultado por aqui.</h2><p className="mt-2 text-sm text-muted-foreground">Tente outro termo ou selecione todas as áreas.</p></div>}
      </>}
    </div>
  </main>;
}

function OpenResult({ hit }: { hit: UniversalHit }) {
  if (hit.area === "estudio") return <Button asChild variant="link" className="px-0"><Link to="/estudio" search={{ ...(hit.workId ? { work: hit.workId } : {}), ...(hit.chapterId ? { chapter: hit.chapterId } : {}), kind: hit.kind }}>Abrir no Estúdio <ArrowRight /></Link></Button>;
  if (hit.area === "biblioteca") return <Button asChild variant="link" className="px-0"><Link to="/biblioteca" search={{ q: hit.title, ...(hit.workId ? { work: hit.workId } : {}) }}>Abrir na Biblioteca <ArrowRight /></Link></Button>;
  if (hit.area === "conversa" || hit.area === "memoria") return <Button asChild variant="link" className="px-0"><Link to="/assistente" search={{ ...(hit.projectId ? { project: hit.projectId } : {}) }}>Abrir projeto da Lia <ArrowRight /></Link></Button>;
  if (hit.area === "atelie") return <Button asChild variant="link" className="px-0"><Link to="/atelie" search={{ ...(hit.draftId ? { draft: hit.draftId } : {}) }}>Abrir experimento <ArrowRight /></Link></Button>;
  if (hit.area === "write") return <Button asChild variant="link" className="px-0"><Link to="/write" search={{ ...(hit.draftId ? { draft: hit.draftId } : {}) }}>Abrir documento <ArrowRight /></Link></Button>;
  return <Button asChild variant="link" className="px-0"><Link to="/ferramentas" search={{ ...(hit.draftId ? { draft: hit.draftId } : {}) }}>Abrir Ferramentas <ArrowRight /></Link></Button>;
}
