import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Library, Palette, FilePenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hydrateLocalData, readStudio } from "@/lib/local-data";
import { countStudioWords, type StudioWork } from "@/lib/studio-data";

export function RecentWorks() {
  const [works, setWorks] = useState<StudioWork[]>([]);
  useEffect(() => {
    let cancelled = false;
    void hydrateLocalData().then(() => {
      if (!cancelled) setWorks([...readStudio().works].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3));
    });
    return () => { cancelled = true; };
  }, []);
  return <section className="border-b border-border bg-background">
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0"><p className="text-xs font-medium text-primary">SEU ESPAÇO CRIATIVO</p><h2 className="mt-1 text-2xl font-semibold">Continue sua criação</h2></div>
        <Button asChild variant="ghost" size="icon"><Link to="/estudio" aria-label="Abrir Estúdio" title="Abrir Estúdio"><ArrowRight /></Link></Button>
      </div>
      <div className="mt-5 grid min-w-0 gap-3 sm:grid-cols-3">
        {works.map((work) => <Link key={work.id} to="/estudio" search={{ work: work.id }} className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card p-4 hover:border-primary">
          <BookOpen className="h-6 w-6 shrink-0 text-primary" /><div className="min-w-0"><h3 className="truncate text-base font-semibold">{work.title || "Obra sem título"}</h3><p className="mt-1 text-xs text-muted-foreground">{work.chapters.length} cap. · {countStudioWords(work).toLocaleString("pt-BR")} palavras</p></div><ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>)}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild variant="ghost"><Link to="/atelie"><Palette /> Ateliê</Link></Button>
        <Button asChild variant="ghost"><Link to="/write"><FilePenLine /> Write</Link></Button>
        <Button asChild variant="ghost"><Link to="/biblioteca"><Library /> Biblioteca</Link></Button>
      </div>
    </div>
  </section>;
}