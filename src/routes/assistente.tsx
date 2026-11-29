import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, useEffect } from "react";
import {
  BookOpen,
  Copy,
  FolderPlus,
  RotateCcw,
  Send,
  Square,
} from "lucide-react";
import { MODES, type ModeId } from "@/lib/letria-prompts";
import { LetriaClientError, streamLetria } from "@/lib/stream-letria";
import {
  createProject,
  MAX_INPUT_CHARS,
  readProjects,
  writeProjects,
  type StoredMessage,
  type WritingProject,
} from "@/lib/local-data";
import { Markdown } from "@/components/markdown";
import { LiaAvatar } from "@/components/site-chrome";

export const Route = createFileRoute("/assistente")({
  head: () => ({
    meta: [
      { title: "Assistente — Letria" },
      { name: "description", content: "Converse com a Lia e desenvolva suas ideias, histórias e textos." },
      { property: "og:title", content: "Assistente — Letria" },
      { property: "og:description", content: "Converse com a Lia, a bibliotecária de IA do Letria." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Assistente,
});

const starters = [
  "Quero começar a escrever um livro, mas não sei por onde começar.",
  "Me ajude a criar um personagem misterioso.",
  "Preciso escrever um e-mail profissional.",
  "Me dê ideias para um conto de terror.",
];

function Assistente() {
  const [projects, setProjects] = useState<WritingProject[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState("");
  const [storageWarning, setStorageWarning] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const activeProject = projects.find((project) => project.id === activeId);

  useEffect(() => {
    const saved = readProjects();
    const initial = saved.length ? saved : [createProject()];
    setProjects(initial);
    setActiveId(initial[0]!.id);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) setStorageWarning(!writeProjects(projects));
  }, [hydrated, projects]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [activeProject?.messages]);

  function updateProject(id: string, changes: Partial<WritingProject>) {
    setProjects((current) =>
      current.map((project) =>
        project.id === id
          ? { ...project, ...changes, updatedAt: new Date().toISOString() }
          : project,
      ),
    );
  }

  function newProject() {
    if (busy) return;
    const project = createProject();
    setProjects((current) => [project, ...current]);
    setActiveId(project.id);
    setInput("");
    setNotice("");
  }

  async function send(
    text: string,
    options?: { visibleBase?: StoredMessage[]; requestHistory?: StoredMessage[] },
  ) {
    const trimmed = text.trim();
    const project = projects.find((item) => item.id === activeId);
    if (!trimmed || !project || busy) return;
    if (trimmed.length > MAX_INPUT_CHARS) {
      setNotice(`O limite por mensagem é ${MAX_INPUT_CHARS.toLocaleString("pt-BR")} caracteres.`);
      return;
    }

    const visibleBase = options?.visibleBase ?? project.messages;
    const requestHistory =
      options?.requestHistory ??
      [
        ...project.messages
          .slice(1)
          .filter((message) => !message.error)
          .map(({ role, content }) => ({ role, content })),
        { role: "user" as const, content: trimmed },
      ];
    const userMessage: StoredMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
    };
    const assistantMessage: StoredMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
    };
    const title =
      project.title === "Nova história"
        ? `${trimmed.slice(0, 44).trim()}${trimmed.length > 44 ? "…" : ""}`
        : project.title;
    updateProject(project.id, {
      title,
      messages: [...visibleBase, userMessage, assistantMessage],
    });
    setInput("");
    setNotice("");
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamLetria(
        {
          mode: project.mode,
          messages: requestHistory.slice(-30).map(({ role, content }) => ({ role, content })),
          memory: project.memory,
        },
        (chunk) => {
          setProjects((current) =>
            current.map((item) => {
              if (item.id !== project.id) return item;
              const messages = [...item.messages];
              const last = messages[messages.length - 1];
              if (last?.id !== assistantMessage.id) return item;
              messages[messages.length - 1] = { ...last, content: last.content + chunk };
              return { ...item, messages, updatedAt: new Date().toISOString() };
            }),
          );
        },
        controller.signal,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        const message =
          error instanceof LetriaClientError
            ? error.message
            : "A conexão foi interrompida. Tente gerar a resposta novamente.";
        setProjects((current) =>
          current.map((item) => {
            if (item.id !== project.id) return item;
            const messages = [...item.messages];
            const last = messages[messages.length - 1];
            if (last?.id !== assistantMessage.id) return item;
            messages[messages.length - 1] = { ...last, content: message, error: message };
            return { ...item, messages, updatedAt: new Date().toISOString() };
          }),
        );
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  }

  function regenerate(assistantIndex: number) {
    if (busy || !activeProject) return;
    let userIndex = assistantIndex - 1;
    while (userIndex >= 0 && activeProject.messages[userIndex]?.role !== "user") userIndex -= 1;
    const userMessage = activeProject.messages[userIndex];
    if (!userMessage) return;
    const visibleBase = activeProject.messages.slice(0, userIndex);
    const requestHistory = [
      ...visibleBase
        .slice(1)
        .filter((message) => !message.error)
        .map(({ role, content }) => ({ role, content })),
      { role: "user" as const, content: userMessage.content },
    ];
    void send(userMessage.content, { visibleBase, requestHistory });
  }

  async function copyMessage(message: StoredMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId(""), 1400);
    } catch {
      setNotice("Não consegui acessar a área de transferência neste navegador.");
    }
  }

  function setMemory(field: keyof WritingProject["memory"], value: string) {
    if (!activeProject) return;
    updateProject(activeProject.id, {
      memory: { ...activeProject.memory, [field]: value },
    });
  }

  return (
    <main className="mx-auto flex h-[calc(100dvh-4rem)] max-w-4xl flex-col px-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-border py-3">
        <label className="sr-only" htmlFor="project-picker">Projeto salvo</label>
        <select
          id="project-picker"
          value={activeId}
          disabled={!hydrated || busy}
          onChange={(event) => {
            setActiveId(event.target.value);
            setNotice("");
          }}
          className="min-w-0 flex-1 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium"
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>{project.title}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={newProject}
          disabled={!hydrated || busy}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
        >
          <FolderPlus className="h-4 w-4" /> Novo projeto
        </button>
        <span className="w-full text-xs text-muted-foreground sm:ml-auto sm:w-auto">
          {storageWarning ? "Armazenamento do navegador cheio" : "Salvo neste navegador"}
        </span>
      </div>

      {activeProject && (
        <>
          <div className="flex gap-2 overflow-x-auto py-3">
            {(Object.keys(MODES) as ModeId[]).map((id) => (
              <button
                key={id}
                title={MODES[id].hint}
                onClick={() => updateProject(activeProject.id, { mode: id })}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${activeProject.mode === id ? "bg-gradient-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
              >
                Modo {MODES[id].label.toLowerCase()}
              </button>
            ))}
          </div>

          <details className="mb-3 rounded-xl border border-border bg-card/70">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
              <BookOpen className="h-4 w-4 text-primary" />
              Memória do projeto
              <span className="ml-auto text-xs font-normal text-muted-foreground">personagens, universo e continuidade</span>
            </summary>
            <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2">
              <MemoryField label="Sinopse e objetivo" value={activeProject.memory.synopsis} onChange={(value) => setMemory("synopsis", value)} />
              <MemoryField label="Universo e regras" value={activeProject.memory.world} onChange={(value) => setMemory("world", value)} />
              <MemoryField label="Personagens" value={activeProject.memory.characters} onChange={(value) => setMemory("characters", value)} />
              <MemoryField label="Continuidade e fatos estabelecidos" value={activeProject.memory.continuity} onChange={(value) => setMemory("continuity", value)} />
              <p className="text-xs text-muted-foreground sm:col-span-2">
                A Lia recebe estas notas em cada conversa deste projeto. Elas ficam só neste navegador.
              </p>
            </div>
          </details>

          <div className="flex-1 space-y-5 overflow-y-auto pb-5">
            {activeProject.messages.map((message, index) =>
              message.role === "assistant" ? (
                <div key={message.id} className="flex items-start gap-3">
                  <LiaAvatar />
                  <div className="min-w-0 flex-1">
                    <div className={`rounded-2xl rounded-tl-sm px-4 py-3 leading-relaxed ring-1 ring-border ${message.error ? "bg-destructive/10 text-destructive" : "bg-card"}`}>
                      {message.content ? (
                        message.error ? message.content : <Markdown content={message.content} />
                      ) : (
                        <span className="animate-pulse text-muted-foreground">Lia está escrevendo…</span>
                      )}
                    </div>
                    {index > 0 && message.content && (
                      <div className="mt-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void copyMessage(message)}
                          aria-label="Copiar resposta"
                          title={copiedId === message.id ? "Copiado" : "Copiar"}
                          className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        {busy && index === activeProject.messages.length - 1 ? (
                          <button
                            type="button"
                            onClick={() => abortRef.current?.abort()}
                            aria-label="Parar resposta"
                            title="Parar"
                            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Square className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => regenerate(index)}
                            disabled={busy}
                            aria-label="Gerar resposta novamente"
                            title="Gerar novamente"
                            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                        )}
                        {copiedId === message.id && <span className="text-xs text-muted-foreground">Copiado</span>}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div key={message.id} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-secondary px-4 py-3 text-secondary-foreground">
                  {message.content}
                </div>
              ),
            )}
            {activeProject.messages.length === 1 && (
              <div className="grid gap-2 sm:grid-cols-2">
                {starters.map((starter) => (
                  <button
                    key={starter}
                    onClick={() => void send(starter)}
                    disabled={busy}
                    className="rounded-xl border border-border p-3 text-left text-sm transition-colors hover:bg-accent disabled:opacity-50"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            )}
            <div ref={end} />
          </div>

          {notice && <p role="status" className="mb-2 text-sm text-destructive">{notice}</p>}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
            className="mb-24 rounded-2xl bg-card p-2 shadow-elegant ring-1 ring-border sm:mb-6"
          >
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                maxLength={MAX_INPUT_CHARS}
                onChange={(event) => setInput(event.target.value)}
                rows={2}
                aria-label="Mensagem para a Lia"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                placeholder="Conte sua ideia para a Lia…"
                className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 outline-hidden"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Enviar"
                className="rounded-xl bg-gradient-primary p-3 text-primary-foreground disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="px-2 pt-1 text-right text-xs text-muted-foreground">
              {input.length.toLocaleString("pt-BR")} / {MAX_INPUT_CHARS.toLocaleString("pt-BR")}
            </div>
          </form>
        </>
      )}
    </main>
  );
}

function MemoryField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="space-y-1 text-sm">
      <span className="font-medium">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={3}
        className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-ring"
        placeholder={`Anote ${label.toLowerCase()}…`}
      />
    </label>
  );
}
