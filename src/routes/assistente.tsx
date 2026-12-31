import { Link, createFileRoute } from "@tanstack/react-router";
import { useRef, useState, useEffect } from "react";
import {
  BookOpen,
  Copy,
  Pencil,
  Check,
  X,
  History,
  Mic,
  MicOff,
  Paperclip,
  PanelRightOpen,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Target,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ChatHistorySheet } from "@/components/chat-history-sheet";
import { Markdown } from "@/components/markdown";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LiaAvatar } from "@/components/site-chrome";
import { extractDocumentText } from "@/lib/document-extract";
import { buildLibraryDocumentContext, saveLibraryDocument } from "@/lib/document-store";
import { LetriaClientError, streamLetria } from "@/lib/stream-letria";
import { fitHistory } from "@/lib/ai/lia-context";
import { buildLibraryContext, buildStudioContextForChat } from "@/lib/studio-data";
import {
  batchText,
  MEMORY_UPDATE_THRESHOLD,
  parseMemoryResponse,
  pendingBatches,
  pendingMessageCount,
} from "@/lib/ai/memory-update";
import { estimateTokens } from "@/lib/export-text";
import { diffLines, diffStats } from "@/lib/text-diff";
import { MODES, type ModeId } from "@/lib/letria-prompts";
import {
  createBackupSnapshot,
  createId,
  createProject,
  hydrateLocalData,
  localDateKey,
  MAX_INPUT_CHARS,
  parseBackup,
  readDrafts,
  readProjects,
  readStudio,
  readToolWorkspace,
  readToolVersions,
  writeDrafts,
  writeProjects,
  writeStudio,
  writeToolWorkspace,
  writeToolVersions,
  type ProjectMemory,
  type StoredMessage,
  type TextVersion,
  type WritingProject,
} from "@/lib/local-data";

export const Route = createFileRoute("/assistente")({
  validateSearch: (search: Record<string, unknown>): { project?: string } => typeof search["project"] === "string" ? { project: search["project"] } : {},
  head: () => ({
    meta: [
      { title: "Assistente — Letria" },
      {
        name: "description",
        content: "Converse com a Lia e desenvolva suas ideias, histórias e textos.",
      },
      { property: "og:title", content: "Assistente — Letria" },
      {
        property: "og:description",
        content: "Converse com a Lia, a bibliotecária de IA do Letria.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Assistente,
});

type RecognitionEventLike = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};
type RecognitionErrorLike = { error?: string };
type BrowserRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: RecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type BrowserRecognitionConstructor = new () => BrowserRecognition;
type SpeechWindow = Window & {
  SpeechRecognition?: BrowserRecognitionConstructor;
  webkitSpeechRecognition?: BrowserRecognitionConstructor;
};

const starters = [
  "Quero começar a escrever um livro, mas não sei por onde começar.",
  "Me ajude a criar um personagem misterioso.",
  "Preciso escrever um e-mail profissional.",
  "Me dê ideias para um conto de terror.",
];

const genreTemplates = [
  {
    id: "romance",
    label: "Romance",
    text: "Quero criar uma história de romance. Ajude-me a desenvolver protagonistas com química, um conflito emocional convincente e um arco romântico gradual. Comece propondo três premissas diferentes.",
  },
  {
    id: "terror",
    label: "Terror",
    text: "Quero criar uma história de terror. Priorize atmosfera, tensão crescente e personagens com algo a perder. Evite sustos gratuitos; proponha três premissas com ameaças diferentes.",
  },
  {
    id: "fantasia",
    label: "Fantasia",
    text: "Quero criar uma história de fantasia. Ajude-me a definir um mundo com regras claras, uma protagonista com um objetivo urgente e um conflito que afete esse universo. Proponha três premissas.",
  },
  {
    id: "misterio",
    label: "Mistério",
    text: "Quero criar um mistério com pistas justas, suspeitos com motivos e uma solução surpreendente, mas coerente. Proponha três premissas e indique o segredo central de cada uma.",
  },
  {
    id: "ficcao-cientifica",
    label: "Ficção científica",
    text: "Quero criar uma história de ficção científica. Parta de uma ideia especulativa e explore suas consequências humanas, com regras consistentes e um conflito forte. Proponha três premissas.",
  },
];

function safeFilename(name: string) {
  const cleaned = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "letria";
}

function downloadTextFile(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mergeById<T extends { id: string }>(current: T[], imported: T[]) {
  const merged = new Map(current.map((item) => [item.id, item]));
  const timestamp = (item: T | undefined) => {
    const record = item as
      (T & { updatedAt?: string; savedAt?: string; createdAt?: string }) | undefined;
    const date = record?.updatedAt ?? record?.savedAt ?? record?.createdAt ?? "";
    return Date.parse(date) || 0;
  };
  for (const item of imported) {
    const previous = merged.get(item.id);
    if (!previous || timestamp(item) >= timestamp(previous)) merged.set(item.id, item);
  }
  return [...merged.values()];
}

function projectAsText(project: WritingProject) {
  const memory = [
    ["Estilo e voz", project.memory.style],
    ["Sinopse", project.memory.synopsis],
    ["Universo", project.memory.world],
    ["Personagens", project.memory.characters],
    ["Continuidade", project.memory.continuity],
    ["Resumo da história", project.memory.summary],
    ["Linha do tempo", project.memory.timeline],
    ["Cânone", project.memory.canon],
    ["Estado da narrativa", project.memory.narrative],
    ["Planejamento da obra", project.memory.outline],
  ].filter(([, value]) => value);
  const conversation = project.messages
    .map((message) => `${message.role === "user" ? "Você" : "Lia"}:\n${message.content}`)
    .join("\n\n---\n\n");
  return [
    `# ${project.title}`,
    `Exportado em ${new Date().toLocaleString("pt-BR")}`,
    "",
    "## Memória do projeto",
    ...memory.map(([label, value]) => `${label}:\n${value}`),
    "",
    "## Conversa",
    conversation,
    "",
  ].join("\n");
}

function textForSpeech(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, "Bloco de código omitido.")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_~>`]/g, "")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .trim();
}

function Assistente() {
  const { project: requestedProject } = Route.useSearch();
  const [projects, setProjects] = useState<WritingProject[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState("");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [memoryBusy, setMemoryBusy] = useState(false);
  const [memoryUndo, setMemoryUndo] = useState<{ projectId: string; memory: ProjectMemory } | null>(
    null,
  );
  /** Quando ligado, a Lia incorpora a conversa na memória sozinha após respostas longas. */
  const [autoMemory, setAutoMemory] = useState(true);
  const [diffVersionId, setDiffVersionId] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState(false);
  /** Quantas continuações automáticas já rodaram nesta geração (corta após o limite). */
  const autoContinueCountRef = useRef(0);
  const AUTO_CONTINUE_MAX = 2;
  const CONTINUE_PROMPT =
    "Continue exatamente de onde sua última resposta parou nesta conversa, sem repetir o que já está escrito. Se a resposta anterior foi cortada no meio de uma frase, lista ou cena, complete e siga em frente até concluir o trecho pedido.";
  const [copiedId, setCopiedId] = useState("");
  const [editingMessageId, setEditingMessageId] = useState("");
  const [editingMessageText, setEditingMessageText] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [speakingId, setSpeakingId] = useState("");
  const [listening, setListening] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState("fantasia");
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const dictationBaseRef = useRef("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const activeProject = projects.find((project) => project.id === activeId);
  const contextStudio = activeProject ? readStudio() : null;
  const contextWork = contextStudio?.works.find((work) => work.linkedProjectId === activeProject?.id);
  const contextLibraryItems = contextWork
    ? contextStudio!.libraryItems.filter((item) => item.workId === contextWork.id && !item.deletedAt)
    : [];
  const today = localDateKey();
  const wordsToday =
    activeProject?.dailyWordProgress.date === today ? activeProject.dailyWordProgress.words : 0;
  const hasStoryResponse = Boolean(
    activeProject?.messages.some(
      (message, index) =>
        index > 0 && message.role === "assistant" && message.content && !message.error,
    ),
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await hydrateLocalData();
      if (cancelled) return;
      const saved = readProjects();
      const initial = saved.length ? saved : [createProject()];
      initial.sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
      );
      setProjects(initial);
      let handoffProject = "";
      let handoffPrompt = "";
      try {
        handoffProject = window.sessionStorage.getItem("letria.open-project") ?? "";
        handoffPrompt = window.sessionStorage.getItem("letria.pending-prompt") ?? "";
        window.sessionStorage.removeItem("letria.open-project");
        window.sessionStorage.removeItem("letria.pending-prompt");
      } catch {
        // A conversa continua disponível mesmo quando o armazenamento de sessão está bloqueado.
      }
      setActiveId(
        initial.find((p) => p.id === requestedProject)?.id ??
        initial.find((p) => p.id === handoffProject)?.id ??
        initial[0]?.id ?? "",
      );
      if (handoffPrompt.trim()) setInput(handoffPrompt);
      try {
        const stored = window.localStorage.getItem("letria.autoMemory.v1");
        if (stored === "0" || stored === "false") setAutoMemory(false);
        else setAutoMemory(true);
      } catch {
        setAutoMemory(true);
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [requestedProject]);

  useEffect(() => {
    if (hydrated) setStorageWarning(!writeProjects(projects));
  }, [hydrated, projects]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [activeProject?.messages]);

  useEffect(() => {
    window.speechSynthesis?.cancel();
    setSpeakingId("");
    recognitionRef.current?.stop();
    setListening(false);
  }, [activeId]);

  useEffect(
    () => () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    },
    [],
  );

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
    setDrawerOpen(false);
  }

  function renameProject(id: string, title: string) {
    updateProject(id, { title });
  }

  function togglePinned(id: string) {
    const project = projects.find((item) => item.id === id);
    if (project) updateProject(id, { pinned: !project.pinned });
  }

  function deleteProject(id: string) {
    const project = projects.find((item) => item.id === id);
    if (
      !project ||
      !window.confirm(`Apagar permanentemente “${project.title}” e sua memória salva?`)
    )
      return;
    const remaining = projects.filter((item) => item.id !== id);
    const nextProjects = remaining.length ? remaining : [createProject()];
    setProjects(nextProjects);
    if (activeId === id) setActiveId(nextProjects[0]!.id);
    setNotice("");
  }

  function sendLastReplyToStudio() {
    if (!activeProject) return;
    const last = [...activeProject.messages]
      .reverse()
      .find((m) => m.role === "assistant" && m.content.trim() && !m.error);
    if (!last) {
      setNotice("Não há resposta da Lia para enviar ao Estúdio.");
      return;
    }
    const studio = readStudio();
    const chapter = {
      id: createId(),
      title: `Da conversa · ${activeProject.title}`.slice(0, 80),
      content: last.content.replace(/\n\n_A resposta demorou demais[\s\S]*?_$/u, "").trim(),
    };
    // Prefere a obra já vinculada a este projeto do Assistente.
    let work =
      studio.works.find((w) => w.linkedProjectId === activeProject.id) ??
      studio.works.find((w) => w.id === studio.activeWorkId) ??
      studio.works[0]!;
    work = {
      ...work,
      chapters: [...work.chapters, chapter],
      updatedAt: new Date().toISOString(),
      linkedProjectId: work.linkedProjectId ?? activeProject.id,
    };
    writeStudio({
      ...studio,
      version: 2,
      activeWorkId: work.id,
      works: studio.works.map((w) => (w.id === work.id ? work : w)),
    });
    setNotice(
      `Resposta enviada à obra “${work.title}” como capítulo. Abra o Estúdio para editar.`,
    );
  }

  function exportProject(project: WritingProject) {
    downloadTextFile(
      `${safeFilename(project.title)}.txt`,
      projectAsText(project),
      "text/plain;charset=utf-8",
    );
  }

  function downloadBackup() {
    const backup = createBackupSnapshot();
    downloadTextFile(
      `letria-backup-${localDateKey()}.json`,
      JSON.stringify(backup, null, 2),
      "application/json;charset=utf-8",
    );
    setNotice("Backup baixado. Guarde o arquivo em outro lugar seguro.");
    setDrawerOpen(false);
  }

  async function importBackup(file: File) {
    if (file.size > 50 * 1024 * 1024) {
      setNotice("O backup ultrapassa o limite de 50 MB.");
      return;
    }
    let backup: ReturnType<typeof parseBackup>;
    try {
      backup = parseBackup(await file.text());
    } catch {
      setNotice("Não consegui ler este arquivo de backup.");
      return;
    }
    if (!backup) {
      setNotice("Este arquivo não parece ser um backup válido do Letria.");
      return;
    }
    const mergedProjects = mergeById(projects, backup.projects);
    const mergedDrafts = mergeById(readDrafts(), backup.drafts);
    const mergedVersions = mergeById(readToolVersions(), backup.toolVersions);
    const projectsSaved = writeProjects(mergedProjects);
    const draftsSaved = writeDrafts(mergedDrafts);
    const versionsSaved = writeToolVersions(mergedVersions);
    const workspaceSaved =
      backup.toolWorkspace === null || writeToolWorkspace(backup.toolWorkspace);
    setProjects(mergedProjects);
    if (backup.projects[0]) setActiveId(backup.projects[0].id);
    setStorageWarning(!projectsSaved);
    setNotice(
      projectsSaved && draftsSaved && versionsSaved && workspaceSaved
        ? `Backup importado: ${backup.projects.length} projeto(s) e ${backup.drafts.length} texto(s) mesclados. IDs diferentes foram preservados; o registro mais recente vence quando há IDs iguais.`
        : "Parte do backup não coube no armazenamento do navegador. Exporte um backup e libere espaço antes de tentar novamente.",
    );
    setDrawerOpen(false);
  }

  async function send(
    text: string,
    options?: {
      visibleBase?: StoredMessage[];
      requestHistory?: Pick<StoredMessage, "role" | "content">[];
      countTowardsGoal?: boolean;
    },
  ) {
    const trimmed = text.trim();
    const project = projects.find((item) => item.id === activeId);
    if (!trimmed || !project || busy) return;
    if (trimmed.length > MAX_INPUT_CHARS) {
      setNotice(`O limite por mensagem é ${MAX_INPUT_CHARS.toLocaleString("pt-BR")} caracteres.`);
      return;
    }

    const visibleBase = options?.visibleBase ?? project.messages;
    // Remove rodapé de timeout/erro do conteúdo enviado à Lia (mantém o texto parcial útil).
    const cleanForModel = (role: "user" | "assistant", content: string) => {
      if (role !== "assistant") return content;
      return content
        .replace(/\n\n_A resposta demorou demais[\s\S]*?_$/u, "")
        .replace(/\n\n_A conexão foi interrompida[\s\S]*?_$/u, "")
        .trimEnd();
    };
    const requestHistory = options?.requestHistory ?? [
      ...project.messages
        .slice(1)
        .filter((message) => !message.error)
        .map(({ role, content }) => ({ role, content: cleanForModel(role, content) })),
      { role: "user" as const, content: trimmed },
    ];
    const userMessage: StoredMessage = { id: createId(), role: "user", content: trimmed };
    const assistantMessage: StoredMessage = { id: createId(), role: "assistant", content: "" };
    const title =
      project.title === "Nova história"
        ? `${trimmed.slice(0, 44).trim()}${trimmed.length > 44 ? "…" : ""}`
        : project.title;
    const progressDate = localDateKey();
    const previousWords =
      project.dailyWordProgress.date === progressDate ? project.dailyWordProgress.words : 0;
    const sentWords = trimmed.split(/\s+/).filter(Boolean).length;
    const dailyWordProgress = {
      date: progressDate,
      words: options?.countTowardsGoal === false ? previousWords : previousWords + sentWords,
    };

    updateProject(project.id, {
      title,
      messages: [...visibleBase, userMessage, assistantMessage],
      dailyWordProgress,
    });
    recognitionRef.current?.stop();
    setListening(false);
    setInput("");
    setNotice("");
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let generated = "";
    try {
      const studioSnapshot = readStudio();
      const linkedWork = studioSnapshot.works.find((work) => work.linkedProjectId === project.id);
      const libraryContext = linkedWork
        ? buildLibraryContext(studioSnapshot.libraryItems, linkedWork.id)
        : "";
      const studioContext = linkedWork ? buildStudioContextForChat(linkedWork, trimmed) : "";
      const documentContext = await buildLibraryDocumentContext(
        studioSnapshot.libraryItems,
        linkedWork?.id ?? "",
        trimmed,
      );
      const contextualMemory = libraryContext || documentContext || studioContext
        ? {
            ...project.memory,
            world: [project.memory.world, studioContext, documentContext, libraryContext].filter(Boolean).join("\n\n"),
          }
        : project.memory;
      const streamMeta = await streamLetria(
        {
          mode: project.mode,
          creativity: project.creativity,
          tone: project.tone ?? { formality: 40, verbosity: 55, warmth: 60 },
          messages: fitHistory(requestHistory.map(({ role, content }) => ({ role, content })))
            .messages,
          memory: contextualMemory,
        },
        (chunk) => {
          generated += chunk;
          setProjects((current) => {
            const next = current.map((item) => {
              if (item.id !== project.id) return item;
              const messages = [...item.messages];
              const last = messages[messages.length - 1];
              if (last?.id !== assistantMessage.id) return item;
              messages[messages.length - 1] = { ...last, content: last.content + chunk };
              return { ...item, messages, updatedAt: new Date().toISOString() };
            });
            // Persistência progressiva a cada ~4k caracteres gerados.
            const before = generated.length - chunk.length;
            if (Math.floor(before / 4000) !== Math.floor(generated.length / 4000)) {
              writeProjects(next);
            }
            return next;
          });
        },
        controller.signal,
      );
      // Geração completa: zera contador de continuação automática.
      autoContinueCountRef.current = 0;
      if (!controller.signal.aborted && generated.trim()) {
        const version: TextVersion = {
          id: createId(),
          createdAt: new Date().toISOString(),
          prompt: trimmed,
          content: generated,
        };
        setProjects((current) =>
          current.map((item) =>
            item.id === project.id
              ? { ...item, versions: [version, ...item.versions].slice(0, 100) }
              : item,
          ),
        );
        const inTok = estimateTokens(
          requestHistory.map((m) => m.content).join("\n") + JSON.stringify(project.memory ?? {}),
        );
        const outTok = estimateTokens(generated);
        const quota =
          streamMeta.rateRemaining !== undefined && streamMeta.rateLimit !== undefined
            ? ` · pedidos restantes hoje: ${streamMeta.rateRemaining}/${streamMeta.rateLimit}`
            : "";
        // Aviso leve de custo; memória automática pode sobrescrever em seguida.
        setNotice(
          `Estimativa ~${(inTok + outTok).toLocaleString("pt-BR")} tokens (entrada ~${inTok.toLocaleString("pt-BR")} + saída ~${outTok.toLocaleString("pt-BR")})${quota}`,
        );
        // Continuidade: memória semi-automática ou aviso manual.
        const nextMessages: StoredMessage[] = [
          ...visibleBase,
          userMessage,
          { ...assistantMessage, content: generated },
        ];
        const pending = pendingMessageCount(nextMessages, project.memoryCursor);
        const historyDropped = fitHistory(
          requestHistory.map(({ role, content }) => ({ role, content })),
        ).dropped;
        if (pending >= MEMORY_UPDATE_THRESHOLD) {
          if (autoMemory) {
            void updateMemoryFromChat({
              auto: true,
              projectId: project.id,
              messages: nextMessages,
              memory: project.memory,
              ...(project.memoryCursor ? { memoryCursor: project.memoryCursor } : {}),
            });
          } else {
            setNotice(
              `Há ${pending} mensagens ainda fora da memória. Use "Atualizar com a conversa" ou ligue a memória automática.`,
            );
          }
        } else if (historyDropped > 0 && !(project.memory.summary || "").trim()) {
          if (autoMemory) {
            void updateMemoryFromChat({
              auto: true,
              projectId: project.id,
              messages: nextMessages,
              memory: project.memory,
              ...(project.memoryCursor ? { memoryCursor: project.memoryCursor } : {}),
            });
          } else {
            setNotice(
              "Parte do histórico antigo não entrou no contexto e o resumo da memória está vazio. Atualize a memória para manter a continuidade.",
            );
          }
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        const code = error instanceof LetriaClientError ? error.code : "";
        const message =
          error instanceof LetriaClientError
            ? error.message
            : "A conexão foi interrompida. Tente gerar a resposta novamente.";

        // Pedido bloqueado pela triagem: remove a mensagem do autor e a bolha de erro
        // para o histórico não ficar envenenado e travar as próximas mensagens.
        if (code === "SAFETY_BLOCKED") {
          autoContinueCountRef.current = 0;
          setProjects((current) =>
            current.map((item) => {
              if (item.id !== project.id) return item;
              return {
                ...item,
                messages: visibleBase,
                updatedAt: new Date().toISOString(),
              };
            }),
          );
          setNotice(message);
        } else {
          const partialFromError =
            error instanceof LetriaClientError ? error.partial.trim() : "";
          const partial = (partialFromError || generated).trim();
          const cutOff = code === "TIMEOUT" || code === "STREAM_INTERRUPTED" || Boolean(partial);
          const canAutoContinue =
            cutOff &&
            partial.length > 80 &&
            autoContinueCountRef.current < AUTO_CONTINUE_MAX &&
            (code === "TIMEOUT" || code === "STREAM_INTERRUPTED" || !code);

          setProjects((current) => {
            const next = current.map((item) => {
              if (item.id !== project.id) return item;
              const messages = [...item.messages];
              const last = messages[messages.length - 1];
              if (last?.id !== assistantMessage.id) return item;
              // Mantém o texto parcial; rodapé só se NÃO formos continuar automaticamente.
              if (partial) {
                messages[messages.length - 1] = {
                  ...last,
                  content: canAutoContinue ? partial : `${partial}\n\n_${message}_`,
                };
                // Guarda versão parcial para recuperação.
                const version: TextVersion = {
                  id: createId(),
                  createdAt: new Date().toISOString(),
                  prompt: `${trimmed} (parcial)`,
                  content: partial,
                };
                return {
                  ...item,
                  messages,
                  versions: [version, ...item.versions].slice(0, 100),
                  updatedAt: new Date().toISOString(),
                };
              }
              messages[messages.length - 1] = {
                ...last,
                content: message,
                error: message,
              };
              return { ...item, messages, updatedAt: new Date().toISOString() };
            });
            // Persistência imediata do parcial (IndexedDB / nuvem depois).
            writeProjects(next);
            return next;
          });

          if (canAutoContinue) {
            autoContinueCountRef.current += 1;
            const attempt = autoContinueCountRef.current;
            setNotice(
              `Resposta cortada — continuando automaticamente (${attempt}/${AUTO_CONTINUE_MAX})…`,
            );
            // Espera o busy baixar no finally e dispara a continuação.
            window.setTimeout(() => {
              void send(CONTINUE_PROMPT, { countTowardsGoal: false });
            }, 120);
          } else {
            autoContinueCountRef.current = 0;
            if (partial) {
              setNotice(
                `${message} O trecho já gerado foi salvo. Use “Continuar” para retomar do ponto em que parou.`,
              );
            }
          }
        }
      } else {
        // Usuário cancelou: não continua sozinho.
        autoContinueCountRef.current = 0;
        if (generated.trim()) {
          setProjects((current) => {
            const next = current.map((item) => {
              if (item.id !== project.id) return item;
              const messages = [...item.messages];
              const last = messages[messages.length - 1];
              if (last?.id !== assistantMessage.id) return item;
              messages[messages.length - 1] = { ...last, content: generated };
              return { ...item, messages, updatedAt: new Date().toISOString() };
            });
            writeProjects(next);
            return next;
          });
          setNotice("Geração interrompida. O texto parcial foi salvo.");
        }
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
    void send(userMessage.content, {
      visibleBase,
      requestHistory,
      countTowardsGoal: false,
    });
  }

  function restoreVersion(version: TextVersion) {
    if (!activeProject) return;
    const restored: StoredMessage = {
      id: createId(),
      role: "assistant",
      content: version.content,
    };
    updateProject(activeProject.id, { messages: [...activeProject.messages, restored] });
    setNotice("Versão restaurada na conversa.");
  }

  function beginEditMessage(message: StoredMessage) {
    if (busy) return;
    setEditingMessageId(message.id);
    setEditingMessageText(message.content);
  }

  function cancelEditMessage() {
    setEditingMessageId("");
    setEditingMessageText("");
  }

  function saveEditedMessage(message: StoredMessage, index: number) {
    if (!activeProject || !editingMessageText.trim() || busy) return;
    const updated = activeProject.messages.map((item) =>
      item.id === message.id ? { ...item, content: editingMessageText.trim(), error: undefined } : item,
    );
    // Ao editar uma fala do autor, as respostas posteriores deixam de corresponder
    // ao novo contexto. Removê-las evita que a Lia use uma conversa contraditória.
    const nextMessages = message.role === "user" ? updated.slice(0, index) : updated;
    updateProject(activeProject.id, { messages: nextMessages });
    cancelEditMessage();
    if (message.role === "user") {
      const requestHistory = updated
        .slice(1, index + 1)
        .filter((item) => !item.error)
        .map(({ role, content }) => ({ role, content }));
      void send(editingMessageText.trim(), {
        visibleBase: nextMessages,
        requestHistory,
        countTowardsGoal: false,
      });
      setNotice("Mensagem atualizada. A Lia está respondendo novamente a partir dela.");
    } else {
      setNotice("Resposta editada.");
    }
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

  function toggleSpeech(message: StoredMessage) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setNotice("A leitura em voz alta não está disponível neste navegador.");
      return;
    }
    if (speakingId === message.id) {
      window.speechSynthesis.cancel();
      setSpeakingId("");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textForSpeech(message.content));
    utterance.lang = "pt-BR";
    utterance.onend = () => setSpeakingId((current) => (current === message.id ? "" : current));
    utterance.onerror = () => setSpeakingId((current) => (current === message.id ? "" : current));
    setSpeakingId(message.id);
    window.speechSynthesis.speak(utterance);
  }

  function toggleDictation() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setNotice("Ditado não está disponível neste navegador. Tente no Chrome do Android.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "pt-BR";
    recognition.continuous = true;
    recognition.interimResults = true;
    dictationBaseRef.current = input;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join("");
      const base = dictationBaseRef.current.trim();
      const next = `${base}${base ? "\n\n" : ""}${transcript}`;
      if (next.length > MAX_INPUT_CHARS) {
        setInput(next.slice(0, MAX_INPUT_CHARS));
        setNotice(
          `O ditado parou no limite de ${MAX_INPUT_CHARS.toLocaleString("pt-BR")} caracteres.`,
        );
        recognition.stop();
        return;
      }
      setInput(next);
    };
    recognition.onerror = (event) => {
      setNotice(
        event.error === "not-allowed"
          ? "O navegador não autorizou o microfone."
          : "Não consegui transcrever o áudio. Tente novamente.",
      );
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
      setNotice("Ditado ativo. Toque no microfone novamente para parar.");
    } catch {
      setListening(false);
      setNotice("Não consegui iniciar o microfone. Verifique a permissão do navegador.");
    }
  }

  function setMemory(field: keyof WritingProject["memory"], value: string) {
    if (!activeProject) return;
    updateProject(activeProject.id, {
      memory: { ...activeProject.memory, [field]: value },
    });
  }

  async function updateMemoryFromChat(opts?: {
    /** Chamada automática após uma resposta (não exige activeProject no momento). */
    auto?: boolean;
    projectId?: string;
    messages?: StoredMessage[];
    memory?: ProjectMemory;
    memoryCursor?: string;
  }) {
    const projectId = opts?.projectId ?? activeProject?.id;
    if (!projectId || memoryBusy) return;
    // Manual: não roda no meio de uma geração. Auto: pode rodar logo após a resposta.
    if (!opts?.auto && (busy || !activeProject)) return;

    const messages = opts?.messages ?? activeProject!.messages;
    const baseMemory = opts?.memory ?? activeProject!.memory;
    const baseCursor = opts?.memoryCursor ?? activeProject!.memoryCursor;
    const previousMemory = baseMemory;

    // Processa tudo o que ainda não entrou na memória, em lotes.
    const room = Math.max(1000, MAX_INPUT_CHARS - 60_000);
    const batches = pendingBatches(messages, baseCursor, room, baseMemory);
    if (!batches.length) {
      if (!opts?.auto) {
        setNotice(
          baseCursor
            ? "A memória já está em dia com esta conversa."
            : "Ainda não há conversa para a Lia resumir na memória.",
        );
      }
      return;
    }

    setMemoryBusy(true);
    setNotice(
      opts?.auto
        ? batches.length > 1
          ? `Memória automática: Lia lendo a conversa em ${batches.length} partes…`
          : "Memória automática: Lia atualizando o resumo…"
        : batches.length > 1
          ? `Lia lendo a conversa em ${batches.length} partes…`
          : "",
    );
    let memory = baseMemory;
    let cursor = baseCursor;
    let done = 0;
    try {
      for (const batch of batches) {
        let output = "";
        await streamLetria(
          { tool: "memoria", text: batchText(memory, batch, room), instructions: "" },
          (chunk) => {
            output += chunk;
          },
        );
        memory = parseMemoryResponse(output, memory);
        cursor = batch[batch.length - 1]?.id ?? cursor;
        done += 1;
      }
      setMemoryUndo({ projectId, memory: previousMemory });
      updateProject(projectId, { memory, ...(cursor ? { memoryCursor: cursor } : {}) });
      setNotice(
        opts?.auto
          ? "Memória atualizada automaticamente. Confira os campos; dá para desfazer."
          : "Memória atualizada pela Lia. Confira os campos; dá para desfazer.",
      );
    } catch (error) {
      if (done > 0) {
        setMemoryUndo({ projectId, memory: previousMemory });
        updateProject(projectId, { memory, ...(cursor ? { memoryCursor: cursor } : {}) });
      }
      setNotice(
        error instanceof LetriaClientError
          ? error.message
          : opts?.auto
            ? "A memória automática falhou. Você pode tentar pelo botão Atualizar com a conversa."
            : "Não consegui atualizar a memória agora. Tente de novo em instantes.",
      );
    } finally {
      setMemoryBusy(false);
    }
  }

  function undoMemoryUpdate() {
    if (!memoryUndo) return;
    updateProject(memoryUndo.projectId, { memory: memoryUndo.memory });
    setMemoryUndo(null);
    setNotice("Memória restaurada.");
  }

  function addGenreTemplate() {
    const template = genreTemplates.find((item) => item.id === selectedGenre);
    if (!template) return;
    const next = [input.trim(), template.text].filter(Boolean).join("\n\n");
    if (next.length > MAX_INPUT_CHARS) {
      setNotice("Não há espaço suficiente no campo para inserir este modelo.");
      return;
    }
    setInput(next);
    setNotice(
      `Modelo de ${template.label.toLocaleLowerCase("pt-BR")} inserido. Personalize antes de enviar.`,
    );
  }

  async function attachFile(file: File) {
    setNotice(`Lendo ${file.name}…`);
    try {
      const text = await extractDocumentText(file);
      const project = projects.find((item) => item.id === activeId);
      if (!project) throw new Error("Abra uma conversa antes de anexar um documento.");

      const studio = readStudio();
      const linkedWork = studio.works.find((work) => work.linkedProjectId === project.id);
      const documentId = createId();
      const saved = await saveLibraryDocument({
        id: documentId,
        title: file.name,
        text,
        updatedAt: new Date().toISOString(),
      });
      if (!saved) {
        throw new Error(
          "Não consegui armazenar o documento neste aparelho. Verifique o espaço disponível.",
        );
      }

      const now = new Date().toISOString();
      const libraryItem = {
        id: createId(),
        title: file.name,
        description:
          "Documento anexado para consulta da Lia. O texto integral fica armazenado neste aparelho.",
        category: "Pesquisa" as const,
        workId: linkedWork?.id ?? null,
        url: "",
        documentId,
        createdAt: now,
        updatedAt: now,
      };
      writeStudio({ ...studio, libraryItems: [libraryItem, ...studio.libraryItems] });

      const note = `O documento “${file.name}” foi adicionado à Biblioteca e está disponível para consulta. Use os trechos relevantes como referência para o que vou pedir.`;
      const next = [input.trim(), note].filter(Boolean).join("\n\n");
      if (next.length > MAX_INPUT_CHARS) {
        setNotice(
          `Documento salvo na Biblioteca, mas o campo de mensagem já atingiu o limite de ${MAX_INPUT_CHARS.toLocaleString("pt-BR")} caracteres.`,
        );
        return;
      }
      setInput(next);
      setNotice(`${file.name} foi salvo na Biblioteca. A Lia poderá consultar trechos relevantes quando você enviar sua pergunta.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não consegui ler este arquivo.");
    }
  }

  function continueStory() {
    autoContinueCountRef.current = 0;
    void send(CONTINUE_PROMPT, { countTowardsGoal: false });
  }

  return (
    <main className="chat-shell mx-auto flex h-[calc(100dvh-4.5rem)] min-h-[26rem] max-w-5xl flex-col px-3 sm:px-5">
      <div className="flex items-center gap-2 border-b border-border py-2">
        <ChatHistorySheet
          projects={projects}
          activeId={activeId}
          open={drawerOpen}
          busy={busy}
          onOpenChange={setDrawerOpen}
          onNew={newProject}
          onSelect={(id) => {
            if (busy) return;
            setActiveId(id);
            setInput("");
            setNotice("");
          }}
          onRename={renameProject}
          onTogglePinned={togglePinned}
          onDelete={deleteProject}
          onExportText={exportProject}
          onBackup={downloadBackup}
          onImportBackup={(file) => void importBackup(file)}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{activeProject?.title ?? "Letria"}</p>
          <p className="text-xs text-muted-foreground">
            {storageWarning ? "Não foi possível salvar os dados" : "Salvo neste navegador"}
            {activeProject ? ` · Modo ${MODES[activeProject.mode].label.toLowerCase()}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => setContextOpen(true)} disabled={!activeProject} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40" title="Contexto e memória desta obra" aria-label="Abrir contexto da obra"><PanelRightOpen className="h-4 w-4" /></button>
          <button
            type="button"
            disabled={busy || !activeProject}
            onClick={sendLastReplyToStudio}
            className="rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
            title="Enviar última resposta da Lia como capítulo no Estúdio"
          >
            → Estúdio
          </button>
          <Link
            to="/estudio"
            className="rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Abrir Estúdio
          </Link>
        </div>
      </div>

      {activeProject && (
        <>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pb-5">
            {activeProject.messages.map((message, index) =>
              message.role === "assistant" ? (
                <div key={message.id} className="flex items-start gap-3">
                  <LiaAvatar />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`chat-bubble rounded-2xl rounded-tl-sm px-4 py-4 text-[15px] leading-7 ring-1 ring-border sm:px-5 ${message.error ? "bg-destructive/10 text-destructive" : "bg-card"}`}
                    >
                      {editingMessageId === message.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={editingMessageText}
                            onChange={(event) => setEditingMessageText(event.target.value)}
                            aria-label="Editar mensagem da Lia"
                            className="min-h-32 w-full resize-y rounded-lg border border-border bg-background p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={cancelEditMessage} className="rounded-lg p-2 text-muted-foreground hover:bg-accent" aria-label="Cancelar edição"><X className="h-4 w-4" /></button>
                            <button type="button" onClick={() => saveEditedMessage(message, index)} disabled={!editingMessageText.trim()} className="rounded-lg p-2 text-muted-foreground hover:bg-accent disabled:opacity-40" aria-label={message.role === "user" ? "Salvar e reenviar" : "Salvar edição"} title={message.role === "user" ? "Salvar e reenviar" : "Salvar edição"}><Check className="h-4 w-4" /></button>
                          </div>
                        </div>
                      ) : message.content ? (
                        message.error ? message.content : <Markdown content={message.content} />
                      ) : (
                        <span className="animate-pulse text-muted-foreground">Lia está escrevendo…</span>
                      )}
                    </div>
                    {index > 0 && message.content && (
                      <div className="mt-1 flex items-center gap-1">
                        {!busy && <button type="button" onClick={() => beginEditMessage(message)} aria-label="Editar resposta" title="Editar" className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"><Pencil className="h-4 w-4" /></button>}
                        <button
                          type="button"
                          onClick={() => void copyMessage(message)}
                          aria-label="Copiar resposta"
                          title={copiedId === message.id ? "Copiado" : "Copiar"}
                          className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSpeech(message)}
                          aria-label={
                            speakingId === message.id
                              ? "Parar leitura em voz alta"
                              : "Ouvir resposta"
                          }
                          title={speakingId === message.id ? "Parar leitura" : "Ouvir resposta"}
                          className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          {speakingId === message.id ? (
                            <VolumeX className="h-4 w-4" />
                          ) : (
                            <Volume2 className="h-4 w-4" />
                          )}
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
                        {copiedId === message.id && (
                          <span className="text-xs text-muted-foreground">Copiado</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div key={message.id} className="ml-auto max-w-[92%] sm:max-w-[85%]">
                  <div className="chat-user-bubble whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-secondary px-4 py-3 text-[15px] leading-7 text-secondary-foreground sm:px-5">
                    {editingMessageId === message.id ? (
                      <div className="space-y-2">
                        <textarea value={editingMessageText} onChange={(event) => setEditingMessageText(event.target.value)} aria-label="Editar sua mensagem" className="min-h-28 w-full resize-y rounded-lg border border-border bg-background p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring" />
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={cancelEditMessage} className="rounded-lg p-2 text-muted-foreground hover:bg-accent" aria-label="Cancelar edição"><X className="h-4 w-4" /></button>
                          <button type="button" onClick={() => saveEditedMessage(message, index)} disabled={!editingMessageText.trim()} className="rounded-lg p-2 text-muted-foreground hover:bg-accent disabled:opacity-40" aria-label={message.role === "user" ? "Salvar e reenviar" : "Salvar edição"} title={message.role === "user" ? "Salvar e reenviar" : "Salvar edição"}><Check className="h-4 w-4" /></button>
                        </div>
                      </div>
                    ) : message.content}
                  </div>
                  {editingMessageId !== message.id && !busy && <div className="mt-1 flex justify-end gap-1">
                    <button type="button" onClick={() => void copyMessage(message)} aria-label="Copiar mensagem" title="Copiar" className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"><Copy className="h-4 w-4" /></button>
                    <button type="button" onClick={() => beginEditMessage(message)} aria-label="Editar mensagem" title="Editar" className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"><Pencil className="h-4 w-4" /></button>
                  </div>}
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

          {notice && (
            <p role="status" className="mb-2 text-sm text-muted-foreground">
              {notice}
            </p>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
            className="chat-composer sticky bottom-0 z-10 mb-3 rounded-[1.4rem] border border-border/80 bg-card/95 p-2.5 shadow-elegant backdrop-blur-xl sm:p-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.docx,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) void attachFile(file);
                event.currentTarget.value = "";
              }}
            />
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setOptionsOpen(true)}
                aria-label="Opções do chat"
                title="Modo da Lia, modelos, memória e mais"
                className="chat-composer-action shrink-0 rounded-2xl border border-border p-3.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <textarea
                value={input}
                maxLength={MAX_INPUT_CHARS}
                onChange={(event) => setInput(event.target.value)}
                rows={3}
                aria-label="Mensagem para a Lia"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                placeholder="Conte sua ideia para a Lia…"
                className="chat-input max-h-52 min-h-[5.25rem] min-w-0 flex-1 resize-y overflow-y-auto rounded-xl bg-background/55 px-3 py-3 text-[16px] leading-6 text-foreground outline-hidden placeholder:text-muted-foreground/85 focus:ring-2 focus:ring-ring/50"
              />
              <button
                type="button"
                onClick={toggleDictation}
                disabled={busy}
                aria-label={listening ? "Parar ditado" : "Ditado por voz"}
                title={listening ? "Parar ditado" : "Ditado por voz em português"}
                className={`chat-composer-action shrink-0 rounded-2xl border border-border p-3.5 hover:bg-accent disabled:opacity-50 ${listening ? "text-primary" : "text-muted-foreground"}`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              {busy ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  aria-label="Parar resposta"
                  title="Parar"
                  className="shrink-0 rounded-xl border border-border p-3 text-muted-foreground hover:bg-accent"
                >
                  <Square className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Enviar"
                  className="chat-send-button shrink-0 rounded-2xl bg-gradient-primary p-3.5 text-primary-foreground shadow-sm disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
            {input.length > MAX_INPUT_CHARS / 2 && (
              <p className="px-2 pt-1 text-right text-xs text-muted-foreground">
                {input.length.toLocaleString("pt-BR")} / {MAX_INPUT_CHARS.toLocaleString("pt-BR")}
              </p>
            )}
          </form>

          <Sheet open={contextOpen} onOpenChange={setContextOpen}>
            <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
              <SheetHeader><SheetTitle>Contexto da obra</SheetTitle><SheetDescription>Informações que ajudam a Lia a manter continuidade nesta conversa.</SheetDescription></SheetHeader>
              {activeProject && <div className="mt-5 space-y-4 pb-6">
                {[{ label: "Sinopse", value: activeProject.memory.synopsis }, { label: "Personagens", value: activeProject.memory.characters }, { label: "Universo e regras", value: activeProject.memory.world }, { label: "Continuidade", value: activeProject.memory.continuity }, { label: "Estilo e voz", value: activeProject.memory.style }, { label: "Resumo progressivo", value: activeProject.memory.summary }, { label: "Linha do tempo", value: activeProject.memory.timeline }, { label: "Cânone", value: activeProject.memory.canon }, { label: "Estado da narrativa", value: activeProject.memory.narrative }, { label: "Planejamento", value: activeProject.memory.outline }].map((field) => <section key={field.label} className="rounded-xl border border-border bg-card p-3"><h3 className="text-sm font-semibold">{field.label}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{field.value || "Ainda não há informações salvas nesta seção."}</p></section>)}
                <section className="rounded-xl border border-primary/20 bg-primary/5 p-3">
                  <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Biblioteca da obra</h3><span className="text-xs text-muted-foreground">{contextLibraryItems.length} materiais</span></div>
                  {contextWork ? <p className="mt-1 text-xs text-muted-foreground">Obra vinculada: {contextWork.title}</p> : <p className="mt-1 text-xs text-muted-foreground">Vincule uma obra no Estúdio para compartilhar materiais com esta conversa.</p>}
                  {contextLibraryItems.length > 0 && <ul className="mt-3 space-y-2">{contextLibraryItems.slice(0, 12).map((item) => <li key={item.id} className="rounded-lg bg-background/80 p-2"><div className="text-xs font-medium text-primary">{item.category}</div><div className="mt-0.5 text-sm font-medium">{item.title}</div>{item.description && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">{item.description}</p>}</li>)}</ul>}
                  <p className="mt-3 text-xs text-muted-foreground">A Lia recebe os materiais associados somente a esta obra como referências. Eles não viram fatos do cânone automaticamente.</p>
                </section>
                <p className="text-xs text-muted-foreground">A memória é específica desta conversa/projeto. Para atualizar ou revisar os dados, use as opções de memória do chat.</p>
              </div>}
            </SheetContent>
          </Sheet>

          <Sheet open={optionsOpen} onOpenChange={setOptionsOpen}>
            <SheetContent side="bottom" className="max-h-[96dvh] overflow-y-auto rounded-t-[1.5rem] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:mx-auto sm:max-h-[94dvh] sm:max-w-6xl sm:px-8">
              <SheetHeader>
                <SheetTitle>Opções do chat</SheetTitle>
                <SheetDescription>
                  Modo da Lia, ferramentas de escrita e configurações do projeto.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4 grid gap-6 pb-6">
                <section className="grid gap-2">
                  <h3 className="text-sm font-semibold">Modo da Lia</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(MODES) as ModeId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateProject(activeProject.id, { mode: id })}
                        className={`rounded-xl border p-3 text-left transition-colors ${activeProject.mode === id ? "border-primary bg-primary/10" : "border-border hover:bg-accent"}`}
                      >
                        <span className="block text-sm font-medium">{MODES[id].label}</span>
                        <span className="block text-xs text-muted-foreground">
                          {MODES[id].hint}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="grid gap-2">
                  <h3 className="text-sm font-semibold">Ferramentas de escrita</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor="genre-template">
                      Modelo de gênero
                    </label>
                    <select
                      id="genre-template"
                      value={selectedGenre}
                      onChange={(event) => setSelectedGenre(event.target.value)}
                      className="max-w-44 rounded-lg border border-border bg-background px-2 py-2 text-sm"
                    >
                      {genreTemplates.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        addGenreTemplate();
                        setOptionsOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
                    >
                      <Sparkles className="h-4 w-4" /> Inserir modelo
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOptionsOpen(false);
                        continueStory();
                      }}
                      disabled={busy || !hasStoryResponse}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
                    >
                      <BookOpen className="h-4 w-4" /> Continuar história
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOptionsOpen(false);
                        fileInputRef.current?.click();
                      }}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
                    >
                      <Paperclip className="h-4 w-4" /> Anexar .txt/.docx/.pdf
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Arquivos: extraímos o texto; imagens e OCR não são enviados.
                  </p>
                </section>

                <section className="grid gap-2">
                  <h3 className="text-sm font-semibold">Projeto</h3>
                  <details className="mb-2 rounded-xl border border-border bg-card/70">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
                      <BookOpen className="h-4 w-4 text-primary" />
                      Memória do projeto
                      <span className="ml-auto text-xs font-normal text-muted-foreground">
                        personagens, universo e continuidade
                      </span>
                    </summary>
                    <div className="memory-editor-grid grid gap-5 border-t border-border p-4 sm:p-5 lg:gap-6 lg:p-7">
                      <MemoryField
                        label="Estilo e voz (narração e falas)"
                        value={activeProject.memory.style}
                        onChange={(value) => setMemory("style", value)}
                      />
                      <MemoryField
                        label="Sinopse e objetivo"
                        value={activeProject.memory.synopsis}
                        onChange={(value) => setMemory("synopsis", value)}
                      />
                      <MemoryField
                        label="Universo e regras"
                        value={activeProject.memory.world}
                        onChange={(value) => setMemory("world", value)}
                      />
                      <MemoryField
                        label="Personagens"
                        value={activeProject.memory.characters}
                        onChange={(value) => setMemory("characters", value)}
                      />
                      <MemoryField
                        label="Continuidade e fatos estabelecidos"
                        value={activeProject.memory.continuity}
                        onChange={(value) => setMemory("continuity", value)}
                      />
                      <MemoryField
                        label="Resumo da história até agora"
                        value={activeProject.memory.summary}
                        onChange={(value) => setMemory("summary", value)}
                      />
                      <MemoryField
                        label="Linha do tempo"
                        value={activeProject.memory.timeline}
                        onChange={(value) => setMemory("timeline", value)}
                      />
                      <MemoryField
                        label="Cânone e status das informações"
                        value={activeProject.memory.canon}
                        onChange={(value) => setMemory("canon", value)}
                      />
                      <MemoryField
                        label="Estado atual da narrativa"
                        value={activeProject.memory.narrative}
                        onChange={(value) => setMemory("narrative", value)}
                      />
                      <MemoryField
                        label="Planejamento da obra"
                        value={activeProject.memory.outline}
                        onChange={(value) => setMemory("outline", value)}
                      />
                      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                        <button
                          type="button"
                          disabled={busy || memoryBusy}
                          onClick={() => void updateMemoryFromChat()}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {memoryBusy ? "Lia atualizando…" : "Atualizar com a conversa"}
                        </button>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                          <input
                            type="checkbox"
                            className="rounded border-border"
                            checked={autoMemory}
                            onChange={(event) => {
                              const next = event.target.checked;
                              setAutoMemory(next);
                              try {
                                window.localStorage.setItem(
                                  "letria.autoMemory.v1",
                                  next ? "1" : "0",
                                );
                              } catch {
                                /* ignore quota */
                              }
                              setNotice(
                                next
                                  ? "Memória automática ligada: a Lia atualiza o resumo quando a conversa acumular."
                                  : "Memória automática desligada: use o botão quando quiser incorporar a conversa.",
                              );
                            }}
                          />
                          Automática
                        </label>
                        {(() => {
                          const pending = pendingMessageCount(
                            activeProject.messages,
                            activeProject.memoryCursor,
                          );
                          if (pending <= 0) {
                            return (
                              <span className="text-xs text-muted-foreground">
                                Memória em dia com esta conversa
                              </span>
                            );
                          }
                          return (
                            <span
                              className={
                                pending >= MEMORY_UPDATE_THRESHOLD
                                  ? "text-xs font-medium text-amber-600 dark:text-amber-400"
                                  : "text-xs text-muted-foreground"
                              }
                            >
                              {pending} mensagem{pending === 1 ? "" : "ns"} ainda fora da memória
                            </span>
                          );
                        })()}
                        {memoryUndo && memoryUndo.projectId === activeProject.id && (
                          <button
                            type="button"
                            onClick={undoMemoryUpdate}
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Desfazer
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground sm:col-span-2">
                        Em "Estilo e voz", descreva como narrar e como os personagens falam (por
                        exemplo: terceira pessoa, falas informais com gírias, tom sombrio). Com a
                        memória automática ligada, a Lia incorpora a conversa no resumo quando
                        acumulam várias mensagens fora da memória (ainda dá para desfazer).
                      </p>
                    </div>
                  </details>

                  <details className="mb-2 rounded-xl border border-border bg-card/70">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
                      <SlidersHorizontal className="h-4 w-4 text-primary" />
                      Meta e criatividade
                    </summary>
                    <div className="grid gap-4 border-t border-border p-4 sm:grid-cols-2">
                      <label className="space-y-2 text-sm">
                        <span className="flex items-center justify-between gap-2 font-medium">
                          Criatividade
                          <span className="text-xs font-normal text-muted-foreground">
                            {activeProject.creativity < 35
                              ? "Mais contida"
                              : activeProject.creativity > 70
                                ? "Mais solta"
                                : "Equilibrada"}
                          </span>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={activeProject.creativity}
                          onChange={(event) =>
                            updateProject(activeProject.id, {
                              creativity: Number(event.target.value),
                            })
                          }
                          aria-label="Nível de criatividade da Lia"
                          className="w-full accent-primary"
                        />
                        <span className="block text-xs text-muted-foreground">
                          Ajusta o quanto a Lia explora ideias inesperadas.
                        </span>
                      </label>

                      {(
                        [
                          ["formality", "Formalidade", "Informal", "Formal"],
                          ["verbosity", "Verbosidade", "Curta", "Detalhada"],
                          ["warmth", "Calor", "Sóbrio", "Acolhedor"],
                        ] as const
                      ).map(([key, label, low, high]) => {
                        const tone = activeProject.tone ?? {
                          formality: 40,
                          verbosity: 55,
                          warmth: 60,
                        };
                        return (
                          <label key={key} className="space-y-2 text-sm sm:col-span-1">
                            <span className="flex items-center justify-between gap-2 font-medium">
                              {label}
                              <span className="text-xs font-normal text-muted-foreground">
                                {tone[key] < 35 ? low : tone[key] > 70 ? high : "Equilibrado"}
                              </span>
                            </span>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={tone[key]}
                              onChange={(event) =>
                                updateProject(activeProject.id, {
                                  tone: { ...tone, [key]: Number(event.target.value) },
                                })
                              }
                              aria-label={label}
                              className="w-full accent-primary"
                            />
                          </label>
                        );
                      })}

                      <div className="space-y-2 sm:col-span-2">
                        <label
                          htmlFor="daily-word-goal"
                          className="flex items-center gap-2 text-sm font-medium"
                        >
                          <Target className="h-4 w-4 text-primary" /> Meta diária de palavras
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            id="daily-word-goal"
                            type="number"
                            min="1"
                            max="100000"
                            value={activeProject.dailyWordGoal}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              if (Number.isFinite(value) && value > 0 && value <= 100000) {
                                updateProject(activeProject.id, {
                                  dailyWordGoal: Math.round(value),
                                });
                              }
                            }}
                            className="w-28 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                          />
                          <span className="text-xs text-muted-foreground">
                            palavras enviadas hoje: {wordsToday.toLocaleString("pt-BR")}
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label="Progresso da meta de palavras"
                          aria-valuemin={0}
                          aria-valuemax={activeProject.dailyWordGoal}
                          aria-valuenow={Math.min(wordsToday, activeProject.dailyWordGoal)}
                          className="h-2 overflow-hidden rounded-full bg-muted"
                        >
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{
                              width: `${Math.min(100, (wordsToday / activeProject.dailyWordGoal) * 100)}%`,
                            }}
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Conta as palavras que você envia nesta conversa hoje.
                        </p>
                      </div>
                    </div>
                  </details>

                  <details className="mb-3 rounded-xl border border-border bg-card/70">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
                      <History className="h-4 w-4 text-primary" />
                      Versões geradas
                      <span className="ml-auto text-xs font-normal text-muted-foreground">
                        {activeProject.versions.length}
                      </span>
                    </summary>
                    <div className="max-h-64 space-y-2 overflow-y-auto border-t border-border p-3">
                      {activeProject.versions.length === 0 ? (
                        <p className="px-2 py-3 text-sm text-muted-foreground">
                          As respostas concluídas ficam guardadas aqui para você restaurar depois.
                        </p>
                      ) : (
                        activeProject.versions.map((version, index) => {
                          const lastAssistant = [...activeProject.messages]
                            .reverse()
                            .find((m) => m.role === "assistant" && !m.error);
                          const showingDiff = diffVersionId === version.id;
                          const lines = showingDiff
                            ? diffLines(version.content, lastAssistant?.content ?? "")
                            : [];
                          const stats = showingDiff ? diffStats(lines) : null;
                          return (
                            <div
                              key={version.id}
                              className="rounded-lg border border-border p-2"
                            >
                              <div className="flex items-center gap-2">
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium">{version.prompt}</p>
                                  <p className="text-xs text-muted-foreground">
                                    Versão {activeProject.versions.length - index} ·{" "}
                                    {new Date(version.createdAt).toLocaleString("pt-BR")}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDiffVersionId(showingDiff ? null : version.id)
                                  }
                                  className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent"
                                >
                                  {showingDiff ? "Fechar diff" : "Diff"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => restoreVersion(version)}
                                  className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent"
                                >
                                  Restaurar
                                </button>
                              </div>
                              {showingDiff && stats && (
                                <div className="mt-2 max-h-40 overflow-y-auto rounded-md bg-muted/50 p-2 font-mono text-[11px] leading-4">
                                  <p className="mb-1 text-xs text-muted-foreground">
                                    vs resposta atual · +{stats.added} / −{stats.removed}
                                  </p>
                                  {lines.slice(0, 80).map((line, i) => (
                                    <div
                                      key={`${version.id}-${i}`}
                                      className={
                                        line.type === "add"
                                          ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                                          : line.type === "del"
                                            ? "bg-rose-500/15 text-rose-800 dark:text-rose-300"
                                            : "text-muted-foreground"
                                      }
                                    >
                                      {line.type === "add" ? "+ " : line.type === "del" ? "− " : "  "}
                                      {line.text || " "}
                                    </div>
                                  ))}
                                  {lines.length > 80 && (
                                    <p className="mt-1 text-muted-foreground">… (diff truncado)</p>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </details>
                </section>
              </div>
            </SheetContent>
          </Sheet>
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
        rows={7}
        spellCheck
        className="memory-field-input min-h-44 w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-[15px] leading-6 text-foreground outline-hidden transition focus:border-primary/60 focus:ring-2 focus:ring-ring/35"
        placeholder={`Anote ${label.toLowerCase()}…`}
      />
      <span className="block text-right text-[11px] text-muted-foreground">{value.length.toLocaleString("pt-BR")} caracteres</span>
    </label>
  );
}
