import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { editorialChecklist } from "@/lib/editorial";
import type { StudioWork } from "@/lib/studio-data";

function BookPages({ work, author, print = false }: { work: StudioWork; author: string; print?: boolean }) {
  const prefix = print ? "print" : "preview";
  return <div className="book-pages">
    <section className="book-title-page">
      <img src="/letria-logo.png" alt="" width={64} height={64} className="mx-auto mb-8 h-16 w-16 object-contain" />
      <h1 className="break-words text-center font-serif text-3xl font-semibold">{work.title || "Obra sem título"}</h1>
      {author && <p className="mt-6 text-center text-lg">{author}</p>}
    </section>
    <section className="book-contents">
      <h2 className="mb-6 font-serif text-2xl font-semibold">Sumário</h2>
      <ol className="space-y-3">
        {work.chapters.map((chapter, index) => <li key={chapter.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <span className="text-muted-foreground">{index + 1}.</span>
          <a className="break-words hover:text-primary" href={`#${prefix}-${chapter.id}`}>{chapter.title || "Capítulo sem título"}</a>
        </li>)}
      </ol>
    </section>
    {work.chapters.map((chapter, index) => <section key={chapter.id} id={`${prefix}-${chapter.id}`} className="book-chapter scroll-mt-24">
      <p className="mb-3 text-sm text-muted-foreground">{index + 1}</p>
      <h2 className="mb-8 break-words font-serif text-2xl font-semibold">{chapter.title || "Capítulo sem título"}</h2>
      <div className="book-body whitespace-pre-wrap break-words font-serif leading-8">{chapter.content}</div>
    </section>)}
  </div>;
}

export function BookPreview({ work }: { work: StudioWork }) {
  const [author, setAuthor] = useState("");
  const [font, setFont] = useState("serif");
  const [size, setSize] = useState("medium");
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const issues = editorialChecklist(work);
  return <section className="min-w-0" aria-label="Preparação editorial">
    <div className="mb-6 grid min-w-0 gap-4 border-b border-border pb-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <div className="min-w-0"><h2 className="text-2xl font-semibold">Preparação editorial</h2><p className="mt-2 text-sm text-muted-foreground">Manuscrito completo · {work.chapters.length} capítulos</p></div>
      <Button onClick={() => window.print()}><Printer /> Imprimir / PDF</Button>
      <div className="grid min-w-0 gap-3 sm:col-span-2 sm:grid-cols-3">
        <label className="min-w-0 text-xs text-muted-foreground">Autoria nesta impressão<input aria-label="Autoria nesta impressão" value={author} onChange={(event) => setAuthor(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label>
        <label className="min-w-0 text-xs text-muted-foreground">Fonte<select aria-label="Fonte de leitura" value={font} onChange={(event) => setFont(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="serif">Literária</option><option value="sans">Sem serifa</option></select></label>
        <label className="min-w-0 text-xs text-muted-foreground">Tamanho<select aria-label="Tamanho de leitura" value={size} onChange={(event) => setSize(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="small">Pequeno</option><option value="medium">Médio</option><option value="large">Grande</option></select></label>
      </div>
    </div>
    <details className="mb-6 border-b border-border pb-4" open={issues.length > 0}>
      <summary className="cursor-pointer text-sm font-medium">Pendências editoriais · {issues.length}</summary>
      {issues.length ? <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul> : <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> Títulos e capítulos preenchidos.</p>}
    </details>
    <div className="book-preview mx-auto max-w-3xl border border-border bg-card px-6 py-8 text-card-foreground sm:px-14" data-book-font={font} data-book-size={size}><BookPages work={work} author={author} /></div>
    {mounted && createPortal(<div className="letria-print-book" data-book-font={font} data-book-size={size}><BookPages work={work} author={author} print /></div>, document.body)}
  </section>;
}