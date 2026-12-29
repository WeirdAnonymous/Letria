import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Copy, Download, FilePlus2, Palette, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreativeDestinationPicker } from "@/components/creative-destination";
import { hydrateLocalData, makeSavedDraft, readDrafts, writeDrafts, writeToolWorkspace, type SavedDraft } from "@/lib/local-data";
import { downloadTextFile, safeFilename } from "@/lib/export-text";
import { downloadDocx } from "@/lib/export-docx";

const templates = {
  blank: { label: "Página em branco", text: "" },
  email: { label: "E-mail profissional", text: "Assunto: \n\nOlá, \n\nEscrevo para \n\nPróximos passos:\n\nAtenciosamente,\n" },
  report: { label: "Relatório", text: "Objetivo\n\nContexto\n\nResultados\n\nConclusões\n\nRecomendações\n" },
  academic: { label: "Artigo acadêmico", text: "Título\n\nResumo\n\nIntrodução\n\nMetodologia\n\nResultados e discussão\n\nConsiderações finais\n\nReferências\n" },
  proposal: { label: "Proposta", text: "Apresentação\n\nObjetivo\n\nEscopo\n\nEntregas\n\nCronograma\n\nInvestimento\n\nPróximos passos\n" },
  screenplay: { label: "Roteiro", text: "CENA 1 — LOCAL — DIA/NOITE\n\nAção:\n\nPERSONAGEM\nDiálogo\n\nTransição:\n" },
};
const experiments = {
  blank: { label: "Ideia livre", text: "" },
  character: { label: "Personagem avulso", text: "Nome\n\nDesejo\n\nMedo\n\nContradição\n\nVoz\n\nPossibilidades de desenvolvimento\n" },
  scene: { label: "Experimento de cena", text: "Situação\n\nPersonagens\n\nConflito\n\nDiálogo\n\nDesfechos possíveis\n" },
  world: { label: "Conceito de universo", text: "Conceito\n\nLugar\n\nRegras\n\nCultura\n\nConflitos\n\nPerguntas em aberto\n" },
};

export function CreativeDesk({ mode, requestedDraft }: { mode: "atelier" | "write"; requestedDraft?: string }) {
  const atelier = mode === "atelier";
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [saved, setSaved] = useState<SavedDraft[]>([]);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [changed, setChanged] = useState(false);
  const [template, setTemplate] = useState("blank");
  const options: Record<string, { label: string; text: string }> = atelier ? experiments : templates;
  const source = atelier ? "Ateliê" : "Letria Write";

  useEffect(() => {
    let cancelled = false;
    void hydrateLocalData().then(() => {
      if (cancelled) return;
      const drafts = readDrafts().filter((draft) => draft.tool === mode);
      setSaved(drafts);
      const requested = drafts.find((draft) => draft.id === requestedDraft);
      if (requested) {
        setTitle(requested.title); setText(requested.text); setTemplate(requested.instructions || "blank"); setChanged(false);
      }
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [mode, requestedDraft]);
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  function save() {
    if (!text.trim() || !ready) return;
    const draft = makeSavedDraft({ title: title.trim() || text.slice(0, 48), tool: mode, text, instructions: template, output: "" });
    if (!writeDrafts([draft, ...readDrafts()])) { setNotice("Não foi possível salvar; mantenha esta página aberta."); return; }
    setSaved((previous) => [draft, ...previous]);
    setChanged(false);
    setNotice("Versão guardada neste aparelho e incluída no backup geral.");
  }
  function keepChanges() {
    if (changed && text.trim()) save();
  }
  function newText(value: string) {
    keepChanges();
    const entry = options[value];
    setTitle(""); setText(entry?.text ?? ""); setTemplate(value); setChanged(Boolean(entry?.text)); setNotice("");
  }
  function open(draft: SavedDraft) {
    keepChanges();
    setTitle(draft.title); setText(draft.text); setTemplate(draft.instructions || "blank"); setChanged(false); setNotice("");
  }
  function sendToTools() {
    keepChanges();
    writeToolWorkspace({ tool: "melhorar", text, instructions: "Preserve a intenção e a voz do autor.", output: "" });
  }

  return <main className="atelier-workspace mx-auto min-w-0 max-w-6xl px-4 py-8 pb-28">
    <header className="grid min-w-0 gap-4 border-b border-border pb-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0"><p className="text-xs font-medium text-primary">{atelier ? "EXPERIMENTAÇÃO CRIATIVA" : "ESCRITA PROFISSIONAL E ACADÊMICA"}</p><h1 className="mt-2 text-4xl font-semibold">{atelier ? "Ateliê" : "Letria Write"}</h1><p className="mt-2 text-muted-foreground">{atelier ? "Ideias e possibilidades · fora do cânone das suas obras" : "Documentos, relatórios, propostas e roteiros"}</p></div>
      <Button variant="outline" onClick={() => newText("blank")}><FilePlus2 /> {atelier ? "Novo experimento" : "Novo documento"}</Button>
    </header>
    <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="min-w-0 space-y-6">
        <label className="block text-sm font-medium">{atelier ? "Ponto de partida" : "Modelo"}<select aria-label={atelier ? "Ponto de partida" : "Modelo de documento"} value={template} onChange={(event) => newText(event.target.value)} className="mt-2 w-full min-w-0 rounded-lg border border-border bg-card px-3 py-3 text-sm">{Object.entries(options).map(([key, entry]) => <option key={key} value={key}>{entry.label}</option>)}</select></label>
        <details open className="min-w-0 border-t border-border pt-4"><summary className="cursor-pointer text-sm font-medium">Versões guardadas · {saved.length}</summary><div className="mt-3 grid max-h-64 gap-1 overflow-y-auto">{saved.map((draft) => <Button key={draft.id} variant="ghost" onClick={() => open(draft)} className="h-auto min-w-0 flex-col items-start px-2 py-3 text-left"><span className="block w-full truncate">{draft.title}</span><span className="text-xs font-normal text-muted-foreground">{new Date(draft.savedAt).toLocaleString("pt-BR")}</span></Button>)}{!saved.length && <p className="text-xs text-muted-foreground">Nenhuma versão guardada.</p>}</div></details>
      </aside>
      <section className="min-w-0 space-y-4">
        <input aria-label={atelier ? "Título do experimento" : "Título do documento"} value={title} onChange={(event) => { setTitle(event.target.value); setChanged(true); }} placeholder={atelier ? "Nome do experimento" : "Título do documento"} className="w-full min-w-0 border-b border-border bg-transparent pb-3 font-serif text-2xl outline-none" />
        <textarea aria-label={atelier ? "Texto do experimento" : "Texto do documento"} value={text} onChange={(event) => { setText(event.target.value); setChanged(true); }} placeholder={atelier ? "Uma cena, um personagem, um mundo possível…" : "Comece seu documento…"} className="min-h-80 w-full min-w-0 resize-y rounded-lg border border-border bg-card p-4 text-base leading-8 outline-none focus:ring-2 focus:ring-ring sm:min-h-[460px]" />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs text-muted-foreground"><span>{changed ? "Alterações não salvas" : "Versões locais"}</span><span>{text.trim() ? text.trim().split(/\s+/).length.toLocaleString("pt-BR") : 0} palavras</span></div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!ready || !text.trim()}><Save /> Guardar versão</Button>
          <Button variant="outline" disabled={!text.trim()} onClick={() => { void navigator.clipboard.writeText(text).then(() => setNotice("Texto copiado."), () => setNotice("Não foi possível copiar neste navegador.")); }} title="Copiar texto" aria-label="Copiar texto"><Copy /></Button>
          <Button variant="outline" disabled={!text.trim()} onClick={() => downloadTextFile(`${safeFilename(title || source, "texto")}.txt`, text)}><Download /> TXT</Button>
          {!atelier && <Button variant="outline" disabled={!text.trim()} onClick={() => downloadDocx(title || "documento", title || "Documento", [{ heading: title, body: text }])}><Download /> DOCX</Button>}
          <Button asChild variant="ghost" disabled={!text.trim()}><Link to="/ferramentas" onClick={sendToTools}><Sparkles /> Revisar nas ferramentas</Link></Button>
        </div>
        {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        {text.trim() && <CreativeDestinationPicker content={text} title={title} source={source} />}
        {atelier && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Palette className="h-4 w-4 shrink-0" /> Experimentos permanecem separados até você enviar uma cópia.</p>}
      </section>
    </div>
  </main>;
}