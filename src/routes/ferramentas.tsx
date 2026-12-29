import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Copy, FolderOpen, RotateCcw, Save, Search, Square, Trash2, Wand2 } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { CreativeDestinationPicker } from "@/components/creative-destination";
import { TextComparison } from "@/components/text-comparison";
import { TOOLS, type ToolId } from "@/lib/letria-prompts";
import { LetriaClientError, streamLetria } from "@/lib/stream-letria";
import {
  createId,
  hydrateLocalData,
  makeSavedDraft,
  MAX_TOOL_INPUT_CHARS,
  readDrafts,
  readToolVersions,
  readToolWorkspace,
  writeDrafts,
  writeToolVersions,
  writeToolWorkspace,
  type SavedDraft,
  type ToolVersion,
} from "@/lib/local-data";

export const Route = createFileRoute("/ferramentas")({
  validateSearch: (search: Record<string, unknown>): { draft?: string } => ({ ...(typeof search["draft"] === "string" ? { draft: search["draft"] } : {}) }),
  head: () => ({
    meta: [
      { title: "Ferramentas de escrita — Letria" },
      {
        name: "description",
        content: "Melhore, corrija, resuma, traduza e continue seus textos com IA.",
      },
      { property: "og:title", content: "Ferramentas de escrita — Letria" },
      { property: "og:description", content: "Ferramentas de escrita, comparação de versões e integração com suas obras." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Ferramentas,
});

function Ferramentas() {
  const { draft } = Route.useSearch();
  return <FerramentasWorkspace requestedDraft={draft} />;
}

export function FerramentasWorkspace({ requestedDraft }: { requestedDraft?: string } = {}) {
  const [tool, setTool] = useState<ToolId>("melhorar");
  const [toolSearch, setToolSearch] = useState("");
  const [toolCategory, setToolCategory] = useState("Todas");
  const [text, setText] = useState("");
  const [instr, setInstr] = useState("");
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<SavedDraft[]>([]);
  const [versions, setVersions] = useState<ToolVersion[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const [workspaceWarning, setWorkspaceWarning] = useState(false);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [comparison, setComparison] = useState("original");
  const [transferSource, setTransferSource] = useState("output");
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await hydrateLocalData();
      if (cancelled) return;
      setDrafts(readDrafts());
      setVersions(readToolVersions());
      const workspace = readDrafts().find((draft) => draft.id === requestedDraft) ?? readToolWorkspace();
      if (workspace) {
        if (Object.prototype.hasOwnProperty.call(TOOLS, workspace.tool)) {
          setTool(workspace.tool as ToolId);
        }
        setText(workspace.text);
        setInstr(workspace.instructions);
        setOut(workspace.output);
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [requestedDraft]);

  useEffect(() => {
    if (hydrated) {
      const draftsSaved = writeDrafts(drafts);
      const versionsSaved = writeToolVersions(versions);
      setStorageWarning(!(draftsSaved && versionsSaved));
    }
  }, [drafts, hydrated, versions]);

  useEffect(() => {
    if (!hydrated) return;
    const timeout = window.setTimeout(() => {
      setWorkspaceWarning(!writeToolWorkspace({ tool, text, instructions: instr, output: out }));
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [hydrated, tool, text, instr, out]);

  async function run() {
    if (!text.trim() || busy) return;
    if (text.length > MAX_TOOL_INPUT_CHARS) {
      setNotice(`O limite por texto é ${MAX_TOOL_INPUT_CHARS.toLocaleString("pt-BR")} caracteres.`);
      return;
    }
    setOut("");
    setNotice("");
    setBusy(true);
    const controller = new AbortController();
    setAbortController(controller);
    const requestText = text;
    const requestInstructions = instr;
    const requestTool = tool;
    let generated = "";
    try {
      await streamLetria(
        { tool: requestTool, text: requestText, instructions: requestInstructions },
        (chunk) => {
          generated += chunk;
          setOut((current) => current + chunk);
        },
        controller.signal,
      );
      if (!controller.signal.aborted && generated.trim()) {
        const version: ToolVersion = {
          id: createId(),
          createdAt: new Date().toISOString(),
          tool: requestTool,
          text: requestText,
          instructions: requestInstructions,
          output: generated,
        };
        setVersions((current) => [version, ...current].slice(0, 100));
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        const message =
          error instanceof LetriaClientError
            ? error.message
            : "A conexão foi interrompida. Tente gerar o resultado novamente.";
        const partial = error instanceof LetriaClientError ? error.partial.trim() : "";
        setOut(partial ? `${partial}\n\n${message}` : message);
      }
    } finally {
      setBusy(false);
      setAbortController(null);
    }
  }

  function saveDraft() {
    if (!text.trim() && !out.trim()) return;
    const titleSource = text.trim() || out.trim();
    const draft = makeSavedDraft({
      title: `${titleSource.slice(0, 48)}${titleSource.length > 48 ? "…" : ""}`,
      tool,
      text,
      instructions: instr,
      output: out,
    });
    setDrafts((current) => [draft, ...current]);
    setNotice("Texto salvo neste navegador.");
  }

  function openDraft(draft: SavedDraft) {
    setText(draft.text);
    setInstr(draft.instructions);
    setOut(draft.output);
    if (Object.prototype.hasOwnProperty.call(TOOLS, draft.tool)) setTool(draft.tool as ToolId);
    setNotice("");
  }

  function restoreVersion(version: ToolVersion) {
    setText(version.text);
    setInstr(version.instructions);
    setOut(version.output);
    if (Object.prototype.hasOwnProperty.call(TOOLS, version.tool)) setTool(version.tool as ToolId);
    setNotice("Versão restaurada.");
  }

  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(out);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setNotice("Não consegui acessar a área de transferência neste navegador.");
    }
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 pb-28 sm:py-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">Ferramentas de escrita</h1>
      <p className="mt-2 text-muted-foreground">
        Escolha uma ferramenta, cole seu texto ou descreva o que precisa.
      </p>
      <div className="mt-6 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 lg:mt-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0 space-y-3">
          <label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Buscar ferramenta..." className="w-full rounded-xl border border-border bg-card py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"/></label>
          <div className="flex flex-wrap gap-1.5">{["Todas", "Criatividade", "Revisão", "Organização", "Adaptação"].map((name) => <button key={name} type="button" onClick={() => setToolCategory(name)} className={`rounded-full px-3 py-1.5 text-xs ${toolCategory === name ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{name}</button>)}</div>
          <label className="block text-sm font-medium lg:hidden">
            Ferramenta selecionada
            <select aria-label="Ferramenta selecionada" value={tool} onChange={(event) => setTool(event.target.value as ToolId)} className="mt-2 w-full min-w-0 rounded-lg border border-border bg-card px-3 py-3 text-sm">
              {(Object.keys(TOOLS) as ToolId[]).filter((id) => !("hidden" in TOOLS[id])).map((id) => <option key={id} value={id}>{TOOLS[id].label}</option>)}
            </select>
          </label>
          <div className={`min-w-0 grid-cols-2 gap-2 lg:grid lg:grid-cols-1 ${toolSearch.trim() || toolCategory !== "Todas" ? "grid" : "hidden"}`}>
          {(Object.keys(TOOLS) as ToolId[])
            .filter((id) => !("hidden" in TOOLS[id]))
            .filter((id) => { const label = TOOLS[id].label.toLocaleLowerCase(); const hint = TOOLS[id].hint.toLocaleLowerCase(); const groups: Record<string, string[]> = { Criatividade: ["escrever", "ideias", "titulos", "criar_cena", "desenvolver_personagem"], Revisão: ["melhorar", "gramatica", "estilo", "repeticoes", "analisar_narrativa", "melhorar_dialogos", "analisar_coerencia", "reformular_paragrafos"], Organização: ["reorganizar", "resumir", "palavras"], Adaptação: ["expandir", "encurtar", "traduzir", "publico", "continuar"] }; return (toolCategory === "Todas" || groups[toolCategory]?.includes(id)) && (!toolSearch || `${label} ${hint}`.includes(toolSearch.toLocaleLowerCase())); })
            .map((id) => (
              <Button variant={tool === id ? "secondary" : "ghost"}
                key={id}
                onClick={() => setTool(id)}
                aria-pressed={tool === id}
                className="h-auto min-w-0 flex-col items-start justify-start whitespace-normal rounded-lg px-3 py-2.5 text-left text-sm"
              >
                {TOOLS[id].label}
                <span className="hidden text-xs text-muted-foreground lg:block">
                  {TOOLS[id].hint}
                </span>
              </Button>
            ))}
          </div>
        </div>
        <div className="min-w-0 space-y-4">
          <div>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MAX_TOOL_INPUT_CHARS}
              rows={9}
              aria-label="Seu texto"
              placeholder={
                tool === "escrever" || tool === "ideias"
                  ? "Descreva o que você quer…"
                  : "Cole aqui o seu texto…"
              }
              className="w-full rounded-2xl border border-border bg-card p-4 leading-relaxed outline-hidden focus:ring-2 focus:ring-ring"
            />
            <div className="mt-1 text-right text-xs text-muted-foreground">
              {text.length.toLocaleString("pt-BR")} / {MAX_TOOL_INPUT_CHARS.toLocaleString("pt-BR")}{" "}
              caracteres
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={instr}
              onChange={(event) => setInstr(event.target.value)}
              aria-label="Instruções extras"
              placeholder="Instruções extras (opcional): tom, idioma, público…"
              className="min-w-0 flex-1 rounded-xl border border-border bg-card px-4 py-3 text-sm outline-hidden focus:ring-2 focus:ring-ring"
            />
            <button
              onClick={() => void run()}
              disabled={busy || !text.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-primary px-6 py-3 font-medium text-primary-foreground shadow-elegant disabled:opacity-50"
            >
              <Wand2 className="h-4 w-4" /> {busy ? "Trabalhando…" : TOOLS[tool].label}
            </button>
          </div>

          {(text.trim() || out.trim()) && (
            <button
              type="button"
              onClick={saveDraft}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm hover:bg-accent"
            >
              <Save className="h-4 w-4" /> Salvar texto neste navegador
            </button>
          )}

          {notice && (
            <p role="status" className="text-sm text-muted-foreground">
              {notice}
            </p>
          )}
          {(storageWarning || workspaceWarning) && (
            <p className="text-sm text-destructive">
              O navegador não conseguiu salvar mais textos. Libere espaço e tente novamente.
            </p>
          )}

          {out && (
            <div className="min-w-0 rounded-lg bg-muted/60 p-4 leading-relaxed ring-1 ring-border sm:p-6">
              <div className="mb-3 flex justify-end gap-1">
                <button
                  type="button"
                  onClick={() => void copyOutput()}
                  aria-label="Copiar resultado"
                  title={copied ? "Copiado" : "Copiar resultado"}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-accent"
                >
                  <Copy className="h-4 w-4" />
                </button>
                {busy ? (
                  <button
                    type="button"
                    onClick={() => abortController?.abort()}
                    aria-label="Parar geração"
                    title="Parar"
                    className="rounded-lg p-2 text-muted-foreground hover:bg-accent"
                  >
                    <Square className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void run()}
                    disabled={!text.trim()}
                    aria-label="Gerar novamente"
                    title="Gerar novamente"
                    className="rounded-lg p-2 text-muted-foreground hover:bg-accent disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Markdown content={out} />
            </div>
          )}

          {(text.trim() || out.trim()) && <div className="min-w-0 space-y-4">
            {out.trim() && <label className="block text-xs text-muted-foreground">Texto a enviar
              <select aria-label="Texto a enviar" value={transferSource} onChange={(event) => setTransferSource(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="output">Resultado da ferramenta</option><option value="original">Texto original</option></select>
            </label>}
            <CreativeDestinationPicker content={out.trim() && transferSource === "output" ? out : text} title={`${TOOLS[tool].label} — ${(text || out).slice(0, 40)}`} source={`Ferramentas · ${TOOLS[tool].label} · ${out.trim() && transferSource === "output" ? "resultado" : "texto original"}`} disabled={busy} />
          </div>}

          {out && <details className="min-w-0 rounded-lg border border-border p-4">
            <summary className="cursor-pointer text-sm font-medium">Comparar resultado</summary>
            <label className="mt-3 block text-xs text-muted-foreground">Comparar com
              <select aria-label="Comparar resultado com" value={comparison} onChange={(event) => setComparison(event.target.value)} className="mt-1 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
                <option value="original">Texto original</option>
                {versions.map((version) => <option key={version.id} value={version.id}>{new Date(version.createdAt).toLocaleString("pt-BR")} · {TOOLS[version.tool as ToolId]?.label ?? "Versão"}</option>)}
              </select>
            </label>
            <TextComparison before={comparison === "original" ? text : versions.find((version) => version.id === comparison)?.output ?? ""} after={out} />
          </details>}

          <details className="rounded-xl border border-border">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
              <FolderOpen className="h-4 w-4" />
              Textos salvos neste navegador
              <span className="ml-auto text-xs font-normal text-muted-foreground">
                {drafts.length}
              </span>
            </summary>
            <div className="space-y-2 border-t border-border p-3">
              {drafts.length === 0 ? (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  Os textos que você salvar aparecerão aqui.
                </p>
              ) : (
                drafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="flex items-start gap-2 rounded-lg p-2 hover:bg-muted"
                  >
                    <button
                      type="button"
                      onClick={() => openDraft(draft)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate text-sm font-medium">{draft.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {TOOLS[draft.tool as ToolId]?.label ?? "Texto"} ·{" "}
                        {new Date(draft.savedAt).toLocaleDateString("pt-BR")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDrafts((current) => current.filter((item) => item.id !== draft.id))
                      }
                      aria-label={`Excluir ${draft.title}`}
                      title="Excluir texto salvo"
                      className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </details>
          <details className="rounded-xl border border-border">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
              Histórico de versões
              <span className="ml-auto text-xs font-normal text-muted-foreground">
                {versions.length}
              </span>
            </summary>
            <div className="max-h-72 space-y-2 overflow-y-auto border-t border-border p-3">
              {versions.length === 0 ? (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  Cada resultado concluído será guardado aqui.
                </p>
              ) : (
                versions.map((version) => (
                  <div
                    key={version.id}
                    className="flex items-center gap-2 rounded-lg border border-border p-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {version.text.slice(0, 80) || TOOLS[version.tool as ToolId]?.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {TOOLS[version.tool as ToolId]?.label ?? "Ferramenta"} ·{" "}
                        {new Date(version.createdAt).toLocaleString("pt-BR")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => restoreVersion(version)}
                      className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent"
                    >
                      Restaurar
                    </button>
                  </div>
                ))
              )}
            </div>
          </details>
          <p className="text-center text-xs text-muted-foreground">
            Seu texto e último resultado são salvos automaticamente neste navegador.
          </p>
        </div>
      </div>
    </main>
  );
}
