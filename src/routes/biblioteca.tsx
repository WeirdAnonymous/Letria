import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BookMarked, ExternalLink, FileText, Image, Lightbulb, Plus, Search, Trash2, BookMarked } from "lucide-react";
import { createId, readStudio, writeStudio } from "@/lib/local-data";
import type { StudioLibrary, StudioLibraryItem } from "@/lib/studio-data";

const KEY = "letria.reference-library.v1";
const categories: StudioLibraryItem["category"][] = ["Ideia", "Referência", "Personagem", "Pesquisa"];
export const Route = createFileRoute("/biblioteca")({ component: Biblioteca, head: () => ({ meta: [{ title: "Biblioteca — Letria" }, { name: "description", content: "Organize ideias, referências e materiais das suas obras." }] }) });

function Biblioteca() {
  const [library, setLibrary] = useState<StudioLibrary | null>(null);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [workFilter, setWorkFilter] = useState("Todas");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<StudioLibraryItem["category"]>("Ideia");
  const [workId, setWorkId] = useState("general");
  const [url, setUrl] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    const current = readStudio();
    // Migra materiais da primeira Biblioteca local para o armazenamento do Estúdio,
    // que já participa do backup e da sincronização da conta.
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const old = JSON.parse(raw) as Array<Record<string, unknown>>;
        if (Array.isArray(old) && old.length) {
          const migrated = old.flatMap((item) => {
            const name = typeof item.title === "string" ? item.title.trim() : "";
            if (!name) return [];
            const oldWork = typeof item.work === "string" ? item.work : "Geral";
            const matched = current.works.find((work) => work.title === oldWork);
            const oldCategory = categories.includes(item.category as StudioLibraryItem["category"])
              ? (item.category as StudioLibraryItem["category"])
              : "Referência";
            return [{
              id: typeof item.id === "string" ? item.id : createId(),
              title: name,
              description: typeof item.description === "string" ? item.description : "",
              category: oldCategory,
              workId: matched?.id ?? null,
              url: typeof item.url === "string" ? item.url : "",
              createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } satisfies StudioLibraryItem];
          });
          const known = new Set(current.libraryItems.map((item) => item.id));
          const merged = [...current.libraryItems, ...migrated.filter((item) => !known.has(item.id))];
          const next = { ...current, libraryItems: merged };
          writeStudio(next);
          localStorage.removeItem(KEY);
          setLibrary(next);
        } else setLibrary(current);
      } else setLibrary(current);
    } catch {
      setLibrary(current);
    }
    setReady(true);
  }, []);

  const works = library?.works ?? [];
  const items = (library?.libraryItems ?? []).filter((item) => !item.deletedAt);
  const filtered = useMemo(() => items.filter((item) =>
    (category === "Todas" || item.category === category) &&
    (workFilter === "Todas" || (workFilter === "Geral" ? !item.workId : item.workId === workFilter)) &&
    `${item.title} ${item.description}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())
  ), [items, category, workFilter, query]);

  function persist(next: StudioLibrary) {
    setLibrary(next);
    writeStudio(next);
  }

  function addItem(event: FormEvent) {
    event.preventDefault();
    if (!library || !title.trim()) return;
    const item: StudioLibraryItem = {
      id: createId(), title: title.trim(), description: description.trim(), category: kind,
      workId: workId === "general" ? null : workId, url: url.trim(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    persist({ ...library, libraryItems: [item, ...library.libraryItems] });
    setTitle(""); setDescription(""); setUrl(""); setKind("Ideia"); setWorkId("general"); setFormOpen(false);
  }

  function removeItem(item: StudioLibraryItem) {
    if (!library || !window.confirm(`Remover “${item.title}” da Biblioteca?`)) return;
    const deletedAt = new Date().toISOString();
    persist({ ...library, libraryItems: library.libraryItems.map((entry) => entry.id === item.id ? { ...entry, deletedAt, updatedAt: deletedAt } : entry) });
  }

  const Icon = (kind: StudioLibraryItem["category"]) => kind === "Ideia" ? Lightbulb : kind === "Personagem" ? BookMarked : kind === "Pesquisa" ? FileText : Image;

  if (!ready || !library) return <main className="mx-auto max-w-6xl px-4 py-12 text-sm text-muted-foreground">Carregando sua Biblioteca…</main>;

  return <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-9 pb-24">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Seu acervo criativo</p><h1 className="mt-2 font-serif text-4xl font-semibold">Biblioteca</h1><p className="mt-2 max-w-2xl text-muted-foreground">Guarde ideias, referências, pesquisas e materiais. Cada obra pode ter seu próprio acervo, separado da biblioteca geral.</p></div><button onClick={() => setFormOpen((v) => !v)} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"><Plus className="h-4 w-4"/> Adicionar material</button></div>
    <div className="mt-7 grid gap-3 rounded-2xl border border-border bg-card p-3 sm:grid-cols-[1fr_190px_220px]"><label className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar na biblioteca..." className="w-full rounded-xl bg-muted/60 py-3 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"/></label><select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl bg-muted/60 px-3 py-3 text-sm"><option>Todas</option>{categories.map((c) => <option key={c}>{c}</option>)}</select><select value={workFilter} onChange={(e) => setWorkFilter(e.target.value)} className="rounded-xl bg-muted/60 px-3 py-3 text-sm"><option value="Todas">Todas as obras</option><option value="Geral">Biblioteca geral</option>{works.map((work) => <option key={work.id} value={work.id}>{work.title}</option>)}</select></div>
    {formOpen && <form onSubmit={addItem} className="mt-4 grid gap-3 rounded-2xl border border-primary/30 bg-card p-4 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">Novo material</h2><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"/><select value={kind} onChange={(e) => setKind(e.target.value as StudioLibraryItem["category"])} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm">{categories.map((c) => <option key={c}>{c}</option>)}</select><select value={workId} onChange={(e) => setWorkId(e.target.value)} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="general">Biblioteca geral</option>{works.map((work) => <option key={work.id} value={work.id}>{work.title}</option>)}</select><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link de referência (opcional)" type="url" className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"/><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição, ideia ou observações..." rows={3} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm sm:col-span-2"/><div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setFormOpen(false)} className="rounded-full px-4 py-2 text-sm hover:bg-muted">Cancelar</button><button className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground">Salvar na Biblioteca</button></div></form>}
    <div className="mt-6 flex items-center justify-between"><h2 className="font-semibold">Materiais salvos</h2><span className="text-xs text-muted-foreground">{filtered.length} {filtered.length === 1 ? "item" : "itens"}</span></div>
    {filtered.length ? <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((item) => { const ItemIcon = Icon(item.category); const owner = works.find((work) => work.id === item.workId)?.title ?? "Biblioteca geral"; return <article key={item.id} className="group rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-elegant"><div className="flex items-start justify-between"><span className="rounded-xl bg-secondary p-2.5 text-secondary-foreground"><ItemIcon className="h-5 w-5"/></span><button onClick={() => removeItem(item)} aria-label={`Remover ${item.title}`} className="rounded-lg p-2 text-muted-foreground opacity-70 hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4"/></button></div><p className="mt-4 text-xs font-medium text-primary">{item.category} · {owner}</p><h3 className="mt-1 font-semibold">{item.title}</h3>{item.description && <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{item.description}</p>}{item.url && <a href={item.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">Abrir referência <ExternalLink className="h-3 w-3"/></a>}</article>; })}</div> : <div className="mt-4 rounded-2xl border border-dashed border-border px-5 py-14 text-center"><BookMarked className="mx-auto h-8 w-8 text-muted-foreground"/><h3 className="mt-3 font-semibold">Sua Biblioteca está esperando por ideias</h3><p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Adicione referências, personagens, pesquisas e anotações para encontrá-las facilmente depois.</p><button onClick={() => setFormOpen(true)} className="mt-4 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground">Adicionar primeiro material</button></div>}
    <p className="mt-6 text-xs text-muted-foreground">Os materiais agora fazem parte dos dados do Estúdio e entram no backup e na sincronização da conta. Materiais associados a uma obra são enviados à Lia apenas quando a conversa está vinculada àquela obra.</p>
  </main>;
}
