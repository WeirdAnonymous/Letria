import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, Wand2 } from "lucide-react";
import { TOOLS, type ToolId } from "@/lib/letria-prompts";
import { streamLetria } from "@/lib/stream-letria";

export const Route = createFileRoute("/ferramentas")({
  head: () => ({
    meta: [
      { title: "Ferramentas de escrita — Letria" },
      { name: "description", content: "Melhore, corrija, resuma, traduza e continue seus textos com IA." },
      { property: "og:title", content: "Ferramentas de escrita — Letria" },
      { property: "og:description", content: "15 ferramentas universais de escrita com IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Ferramentas,
});

function Ferramentas() {
  const [tool, setTool] = useState<ToolId>("melhorar");
  const [text, setText] = useState("");
  const [instr, setInstr] = useState("");
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!text.trim() || busy) return;
    setOut(""); setBusy(true);
    try { await streamLetria({ tool, text, instructions: instr }, (c) => setOut((o) => o + c)); }
    catch { setOut("Não consegui concluir agora. Tente novamente."); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 pb-28">
      <h1 className="text-4xl font-semibold">Ferramentas de escrita</h1>
      <p className="mt-2 text-muted-foreground">Escolha uma ferramenta, cole seu texto ou descreva o que precisa.</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
          {(Object.keys(TOOLS) as ToolId[]).map((id) => (
            <button key={id} onClick={() => setTool(id)}
              className={`shrink-0 rounded-xl px-4 py-2.5 text-left text-sm transition-colors ${tool === id ? "bg-secondary font-medium text-secondary-foreground" : "hover:bg-muted"}`}>
              {TOOLS[id].label}
              <span className="hidden text-xs text-muted-foreground lg:block">{TOOLS[id].hint}</span>
            </button>
          ))}
        </div>
        <div className="space-y-4">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} aria-label="Seu texto"
            placeholder={tool === "escrever" || tool === "ideias" ? "Descreva o que você quer…" : "Cole aqui o seu texto…"}
            className="w-full rounded-2xl border border-border bg-card p-4 leading-relaxed outline-hidden focus:ring-2 focus:ring-ring" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <input value={instr} onChange={(e) => setInstr(e.target.value)} aria-label="Instruções extras"
              placeholder="Instruções extras (opcional): tom, idioma, público…" className="min-w-0 flex-1 rounded-xl border border-border bg-card px-4 py-3 text-sm outline-hidden focus:ring-2 focus:ring-ring" />
            <button onClick={run} disabled={busy || !text.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-primary px-6 py-3 font-medium text-primary-foreground shadow-elegant disabled:opacity-50">
              <Wand2 className="h-4 w-4" /> {busy ? "Trabalhando…" : TOOLS[tool].label}
            </button>
          </div>
          {out && (
            <div className="relative whitespace-pre-wrap rounded-2xl bg-muted/60 p-6 leading-relaxed ring-1 ring-border">
              <button onClick={() => navigator.clipboard.writeText(out)} aria-label="Copiar resultado" className="absolute right-3 top-3 rounded-lg p-2 text-muted-foreground hover:bg-accent"><Copy className="h-4 w-4" /></button>
              {out}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
