import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Library, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createId, hydrateLocalData, readStudio, writeStudio } from "@/lib/local-data";
import { transferCreativeText, type CreativeDestination } from "@/lib/creative-transfer";

export function CreativeDestinationPicker({ content, title, source, disabled = false }: {
  content: string; title: string; source: string; disabled?: boolean;
}) {
  const [works, setWorks] = useState<{ id: string; title: string }[]>([]);
  const [workId, setWorkId] = useState("");
  const [destination, setDestination] = useState<CreativeDestination>("scene");
  const [notice, setNotice] = useState("");
  const [sent, setSent] = useState<CreativeDestination | null>(null);
  useEffect(() => {
    let cancelled = false;
    void hydrateLocalData().then(() => {
      if (cancelled) return;
      const library = readStudio();
      setWorks(library.works.map((work) => ({ id: work.id, title: work.title })));
      setWorkId(library.activeWorkId);
    });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => { setNotice(""); setSent(null); }, [content, title, destination, workId]);

  function send() {
    if (disabled || !content.trim()) return;
    try {
      const next = transferCreativeText(readStudio(), {
        id: createId(), content, title, source, workId, destination, createdAt: new Date().toISOString(),
      });
      if (!writeStudio(next)) throw new Error("Não foi possível salvar o texto.");
      setNotice(destination === "library" ? "Cópia salva na Biblioteca deste aparelho." : "Cópia adicionada à obra neste aparelho; o texto original foi preservado.");
      setSent(destination);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível enviar. Seu texto continua aqui.");
    }
  }

  return <section className="min-w-0 border-t border-border pt-4" aria-label="Enviar texto para outra área">
    <h2 className="mb-3 text-base font-semibold">Destino do texto</h2>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="min-w-0 text-xs text-muted-foreground">Obra
        <select aria-label="Obra de destino" value={workId} onChange={(event) => setWorkId(event.target.value)} className="mt-1 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground">
          {destination === "library" && <option value="">Biblioteca geral</option>}
          {works.map((work) => <option key={work.id} value={work.id}>{work.title || "Obra sem título"}</option>)}
        </select>
      </label>
      <label className="min-w-0 text-xs text-muted-foreground">Adicionar como
        <select aria-label="Tipo de destino" value={destination} onChange={(event) => {
          setDestination(event.target.value as CreativeDestination);
          if (!workId && event.target.value !== "library") setWorkId(works[0]?.id ?? "");
        }} className="mt-1 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground">
          <option value="scene">Cena em rascunho</option><option value="chapter">Novo capítulo</option><option value="library">Ideia na Biblioteca</option>
        </select>
      </label>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <Button variant="outline" onClick={send} disabled={disabled || !content.trim() || (destination !== "library" && !workId) || sent !== null}><Send /> Enviar cópia</Button>
      {sent === "library" && <Button asChild variant="ghost"><Link to="/biblioteca" search={{ work: workId || "Geral" }}><Library /> Abrir Biblioteca <ArrowRight /></Link></Button>}
      {sent && sent !== "library" && <Button asChild variant="ghost"><Link to="/estudio" search={{ work: workId, kind: sent === "scene" ? "Cena" : "Capítulo" }}><BookOpen /> Abrir obra <ArrowRight /></Link></Button>}
    </div>
    {notice && <p role="status" className="mt-3 text-sm text-muted-foreground">{notice}</p>}
  </section>;
}