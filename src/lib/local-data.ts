import { MODES, type ModeId } from "@/lib/letria-prompts";
import { idbClearAll, idbGet, idbSet } from "@/lib/idb-store";
import {
  createEmptyLibrary,
  normalizeStudioLibrary,
  type StudioLibrary,
} from "@/lib/studio-data";
import { mergeLegacyReferences } from "./library-migration";
import { markLocalChange } from "@/lib/sync-state";

export const MAX_INPUT_CHARS = 500_000;
export const MAX_TOOL_INPUT_CHARS = 200_000;
export const DAILY_WORD_GOAL_DEFAULT = 500;

const PROJECTS_KEY = "letria.projects.v1";
const DRAFTS_KEY = "letria.drafts.v1";
const TOOL_WORKSPACE_KEY = "letria.tools-workspace.v1";
const TOOL_VERSIONS_KEY = "letria.tool-versions.v1";

const MAX_PROJECT_VERSIONS = 100;
const MAX_DAILY_WORDS = 10_000_000;

export type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: string;
};

export type ProjectMemory = {
  style: string;
  synopsis: string;
  world: string;
  characters: string;
  continuity: string;
  /** Resumo progressivo do que já aconteceu na conversa (camada de memória de longo prazo). */
  summary: string;
  /** Eventos ordenados por data/idade/fase, sem misturar sequência narrativa. */
  timeline: string;
  /** Fatos confirmados, propostas, hipóteses e informações descartadas. */
  canon: string;
  /** Estado narrativo: capítulo atual, ponto exato de parada e pendências imediatas. */
  narrative: string;
  /** Plano de desenvolvimento da obra: arcos, capítulos e decisões ainda abertas. */
  outline: string;
};

export type TextVersion = {
  id: string;
  createdAt: string;
  prompt: string;
  content: string;
};

export type DailyWordProgress = {
  date: string;
  words: number;
};

export type ProjectTone = {
  /** 0 = bem informal … 100 = bem formal */
  formality: number;
  /** 0 = respostas curtas … 100 = respostas longas e detalhadas */
  verbosity: number;
  /** 0 = frio/distante … 100 = acolhedor e próximo */
  warmth: number;
};

export const DEFAULT_TONE: ProjectTone = {
  formality: 40,
  verbosity: 55,
  warmth: 60,
};

export type WritingProject = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  mode: ModeId;
  messages: StoredMessage[];
  memory: ProjectMemory;
  pinned: boolean;
  creativity: number;
  /** Tom da Lia neste projeto (além do modo e da criatividade). */
  tone: ProjectTone;
  dailyWordGoal: number;
  dailyWordProgress: DailyWordProgress;
  versions: TextVersion[];
  /** Id da última mensagem já incorporada à memória pela Lia. */
  memoryCursor?: string;
};

export type SavedDraft = {
  id: string;
  title: string;
  tool: string;
  text: string;
  instructions: string;
  output: string;
  savedAt: string;
};

export type ToolWorkspace = {
  tool: string;
  text: string;
  instructions: string;
  output: string;
};

export type ToolVersion = {
  id: string;
  createdAt: string;
  tool: string;
  text: string;
  instructions: string;
  output: string;
};

export type LetriaBackup = {
  format: "letria-backup";
  version: 1;
  exportedAt: string;
  projects: WritingProject[];
  drafts: SavedDraft[];
  toolWorkspace: ToolWorkspace | null;
  toolVersions: ToolVersion[];
  /** Biblioteca do Estúdio (opcional em backups antigos; migra formato legado). */
  studio?: StudioLibrary | null;
};

export const EMPTY_MEMORY: ProjectMemory = {
  style: "",
  synopsis: "",
  world: "",
  characters: "",
  continuity: "",
  summary: "",
  timeline: "",
  canon: "",
  narrative: "",
  outline: "",
};

const MEMORY_FIELDS = [
  "style",
  "synopsis",
  "world",
  "characters",
  "continuity",
  "summary",
  "timeline",
  "canon",
  "narrative",
  "outline",
] as const;

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createId(): string {
  return makeId();
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isValidMode(value: unknown): value is ModeId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MODES, value);
}

function normalizeNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeDate(value: unknown, fallback: string): string {
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
    return value;
  }

  return fallback;
}

export function createProject(
  title = "Nova história",
  mode: ModeId = "assistente",
): WritingProject {
  const now = new Date().toISOString();

  return {
    id: makeId(),
    title,
    createdAt: now,
    updatedAt: now,
    mode,
    messages: [
      {
        id: makeId(),
        role: "assistant",
        content:
          "Olá! Boas-vindas ao Letria! Que bom ter você por aqui. Já tem alguma ideia em mente ou quer descobrir o que podemos criar juntos?",
      },
    ],
    memory: { ...EMPTY_MEMORY },
    pinned: false,
    creativity: 60,
    tone: { ...DEFAULT_TONE },
    dailyWordGoal: DAILY_WORD_GOAL_DEFAULT,
    dailyWordProgress: {
      date: localDateKey(),
      words: 0,
    },
    versions: [],
  };
}

// --------------------------------------------------
// VALIDAÇÃO E NORMALIZAÇÃO
// --------------------------------------------------

function normalizeMemory(value: unknown): ProjectMemory {
  if (!isRecord(value)) {
    return { ...EMPTY_MEMORY };
  }

  return {
    style: isString(value["style"]) ? value["style"] : "",
    synopsis: isString(value["synopsis"]) ? value["synopsis"] : "",
    world: isString(value["world"]) ? value["world"] : "",
    characters: isString(value["characters"]) ? value["characters"] : "",
    continuity: isString(value["continuity"]) ? value["continuity"] : "",
    summary: isString(value["summary"]) ? value["summary"] : "",
    timeline: isString(value["timeline"]) ? value["timeline"] : "",
    canon: isString(value["canon"]) ? value["canon"] : "",
    narrative: isString(value["narrative"]) ? value["narrative"] : "",
    outline: isString(value["outline"]) ? value["outline"] : "",
  };
}

function isStoredMessage(value: unknown): value is StoredMessage {
  return (
    isRecord(value) &&
    isString(value["id"]) &&
    (value["role"] === "user" || value["role"] === "assistant") &&
    isString(value["content"]) &&
    (value["error"] === undefined || isString(value["error"]))
  );
}

function isTextVersion(value: unknown): value is TextVersion {
  return (
    isRecord(value) &&
    isString(value["id"]) &&
    isString(value["createdAt"]) &&
    isString(value["prompt"]) &&
    isString(value["content"])
  );
}

function isSavedDraft(value: unknown): value is SavedDraft {
  return (
    isRecord(value) &&
    isString(value["id"]) &&
    isString(value["title"]) &&
    isString(value["tool"]) &&
    isString(value["text"]) &&
    isString(value["instructions"]) &&
    isString(value["output"]) &&
    isString(value["savedAt"])
  );
}

function isToolVersion(value: unknown): value is ToolVersion {
  return (
    isRecord(value) &&
    isString(value["id"]) &&
    isString(value["createdAt"]) &&
    isString(value["tool"]) &&
    isString(value["text"]) &&
    isString(value["instructions"]) &&
    isString(value["output"])
  );
}

function isToolWorkspace(value: unknown): value is ToolWorkspace {
  return (
    isRecord(value) &&
    isString(value["tool"]) &&
    isString(value["text"]) &&
    isString(value["instructions"]) &&
    isString(value["output"])
  );
}

function normalizeProjects(values: unknown[]): WritingProject[] {
  return values.flatMap((value) => {
    if (
      !isRecord(value) ||
      !isString(value["id"]) ||
      !isString(value["title"]) ||
      !Array.isArray(value["messages"])
    ) {
      return [];
    }

    const now = new Date().toISOString();

    const messages = value["messages"].filter(isStoredMessage);

    const versions = Array.isArray(value["versions"])
      ? value["versions"].filter(isTextVersion)
      : [];

    const progress = isRecord(value["dailyWordProgress"]) ? value["dailyWordProgress"] : {};

    const creativity = normalizeNumber(value["creativity"], 60, 0, 100);
    const toneRaw = isRecord(value["tone"]) ? value["tone"] : {};
    const tone: ProjectTone = {
      formality: normalizeNumber(toneRaw["formality"], DEFAULT_TONE.formality, 0, 100),
      verbosity: normalizeNumber(toneRaw["verbosity"], DEFAULT_TONE.verbosity, 0, 100),
      warmth: normalizeNumber(toneRaw["warmth"], DEFAULT_TONE.warmth, 0, 100),
    };

    const dailyWordGoal = normalizeNumber(
      value["dailyWordGoal"],
      DAILY_WORD_GOAL_DEFAULT,
      1,
      100_000,
    );

    return [
      {
        id: value["id"],
        title: value["title"],

        createdAt: normalizeDate(value["createdAt"], now),
        updatedAt: normalizeDate(value["updatedAt"], now),

        mode: isValidMode(value["mode"]) ? value["mode"] : "assistente",

        messages,

        memory: normalizeMemory(value["memory"]),

        ...(isString(value["memoryCursor"]) ? { memoryCursor: value["memoryCursor"] } : {}),

        pinned: value["pinned"] === true,

        creativity,
        tone,
        dailyWordGoal,

        dailyWordProgress: {
          date: normalizeDate(progress["date"], localDateKey()),
          words: normalizeNumber(progress["words"], 0, 0, MAX_DAILY_WORDS),
        },

        versions: versions.slice(0, MAX_PROJECT_VERSIONS),
      },
    ];
  });
}

// --------------------------------------------------
// ARMAZENAMENTO (IndexedDB + cache em memória)
// localStorage só entra como migração legada / fallback pequeno.
// --------------------------------------------------

type DataCache = {
  projects: WritingProject[] | null;
  drafts: SavedDraft[] | null;
  toolVersions: ToolVersion[] | null;
  toolWorkspace: ToolWorkspace | null | undefined;
  studio: StudioLibrary | null;
};

const cache: DataCache = {
  projects: null,
  drafts: null,
  toolVersions: null,
  toolWorkspace: undefined,
  studio: null,
};

const STUDIO_LS_KEY = "letria.studio.v1";

let hydratePromise: Promise<boolean> | null = null;
let storageReady = false;

function readArrayFromLocalStorage<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

function readWorkspaceFromLocalStorage(): ToolWorkspace | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TOOL_WORKSPACE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    return isToolWorkspace(value)
      ? {
          tool: value.tool,
          text: value.text,
          instructions: value.instructions,
          output: value.output,
        }
      : null;
  } catch {
    return null;
  }
}

/** Tenta gravar no localStorage só se o payload for pequeno (preferências / fallback). */
function tryLocalStorageWrite(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    const json = JSON.stringify(value);
    if (typeof json !== "string") return false;
    // Evita estourar a cota: projetos grandes ficam só no IndexedDB.
    if (json.length > 1_500_000) return false;
    window.localStorage.setItem(key, json);
    return true;
  } catch {
    return false;
  }
}

function clearLocalStorageKeys() {
  if (typeof window === "undefined") return;
  for (const key of [PROJECTS_KEY, DRAFTS_KEY, TOOL_WORKSPACE_KEY, TOOL_VERSIONS_KEY]) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

/**
 * Carrega dados do IndexedDB (ou migra do localStorage na primeira vez).
 * Chame uma vez no boot da UI antes de confiar só no cache.
 */
export function hydrateLocalData(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (storageReady) return Promise.resolve(true);
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    try {
      const [idbProjects, idbDrafts, idbVersions, idbWorkspace, idbStudio] = await Promise.all([
        idbGet<unknown[]>("projects"),
        idbGet<unknown[]>("drafts"),
        idbGet<unknown[]>("toolVersions"),
        idbGet<ToolWorkspace | null>("toolWorkspace"),
        idbGet<unknown>("studio"),
      ]);

      const lsProjects = normalizeProjects(readArrayFromLocalStorage<unknown>(PROJECTS_KEY));
      const lsDrafts = readArrayFromLocalStorage<unknown>(DRAFTS_KEY).filter(isSavedDraft);
      const lsVersions = readArrayFromLocalStorage<unknown>(TOOL_VERSIONS_KEY).filter(isToolVersion);
      const lsWorkspace = readWorkspaceFromLocalStorage();
      let lsStudio: StudioLibrary | null = null;
      try {
        const raw = window.localStorage.getItem(STUDIO_LS_KEY);
        if (raw) lsStudio = normalizeStudioLibrary(JSON.parse(raw));
      } catch {
        lsStudio = null;
      }

      const projects =
        idbProjects && Array.isArray(idbProjects) && idbProjects.length
          ? normalizeProjects(idbProjects)
          : lsProjects;
      const drafts =
        idbDrafts && Array.isArray(idbDrafts) && idbDrafts.length
          ? idbDrafts.filter(isSavedDraft)
          : lsDrafts;
      const toolVersions =
        idbVersions && Array.isArray(idbVersions) && idbVersions.length
          ? idbVersions.filter(isToolVersion)
          : lsVersions;
      const toolWorkspace =
        idbWorkspace !== undefined
          ? idbWorkspace && isToolWorkspace(idbWorkspace)
            ? idbWorkspace
            : null
          : lsWorkspace;
      let studio = idbStudio
        ? normalizeStudioLibrary(idbStudio)
        : lsStudio ?? createEmptyLibrary();

      try {
        const legacy = window.localStorage.getItem("letria.reference-library.v1");
        if (legacy) studio = mergeLegacyReferences(studio, JSON.parse(legacy));
      } catch { /* Keep unreadable original references intact. */ }

      cache.projects = projects;
      cache.drafts = drafts;
      cache.toolVersions = toolVersions;
      cache.toolWorkspace = toolWorkspace;
      cache.studio = studio;

      // Garante persistência no IDB e remove cópias grandes do localStorage.
      const saved = await Promise.all([
        idbSet("projects", projects),
        idbSet("drafts", drafts),
        idbSet("toolVersions", toolVersions),
        idbSet("toolWorkspace", toolWorkspace),
        idbSet("studio", studio),
      ]);
      // Delete legacy copies only after every IndexedDB transaction succeeds.
      if (saved.every(Boolean)) {
        clearLocalStorageKeys();
        try { window.localStorage.removeItem(STUDIO_LS_KEY); } catch { /* keep original */ }
      }

      storageReady = true;
      return saved.every(Boolean);
    } catch (error) {
      console.error("Letria: falha ao hidratar armazenamento local.", error);
      // Fallback: pelo menos o que ainda estiver no localStorage.
      cache.projects = normalizeProjects(readArrayFromLocalStorage<unknown>(PROJECTS_KEY));
      cache.drafts = readArrayFromLocalStorage<unknown>(DRAFTS_KEY).filter(isSavedDraft);
      cache.toolVersions = readArrayFromLocalStorage<unknown>(TOOL_VERSIONS_KEY).filter(
        isToolVersion,
      );
      cache.toolWorkspace = readWorkspaceFromLocalStorage();
      try {
        const raw = window.localStorage.getItem(STUDIO_LS_KEY);
        cache.studio = raw ? normalizeStudioLibrary(JSON.parse(raw)) : createEmptyLibrary();
      } catch {
        cache.studio = createEmptyLibrary();
      }
      storageReady = true;
      return false;
    }
  })();

  return hydratePromise;
}

export function isLocalDataReady() {
  return storageReady;
}

// --------------------------------------------------
// PROJETOS
// --------------------------------------------------

export function readProjects(): WritingProject[] {
  if (cache.projects) return cache.projects;
  return normalizeProjects(readArrayFromLocalStorage<unknown>(PROJECTS_KEY));
}

export function writeProjects(projects: WritingProject[]): boolean {
  if (!Array.isArray(projects)) return false;
  cache.projects = projects;
  markLocalChange();
  void idbSet("projects", projects).then((ok) => {
    if (!ok) tryLocalStorageWrite(PROJECTS_KEY, projects);
  });
  return true;
}

// --------------------------------------------------
// RASCUNHOS
// --------------------------------------------------

export function readDrafts(): SavedDraft[] {
  if (cache.drafts) return cache.drafts;
  return readArrayFromLocalStorage<unknown>(DRAFTS_KEY).filter(isSavedDraft);
}

export function writeDrafts(drafts: SavedDraft[]): boolean {
  if (!Array.isArray(drafts) || !drafts.every(isSavedDraft)) return false;
  cache.drafts = drafts;
  markLocalChange();
  void idbSet("drafts", drafts).then((ok) => {
    if (!ok) tryLocalStorageWrite(DRAFTS_KEY, drafts);
  });
  return true;
}

// --------------------------------------------------
// VERSÕES DAS FERRAMENTAS
// --------------------------------------------------

export function readToolVersions(): ToolVersion[] {
  if (cache.toolVersions) return cache.toolVersions;
  return readArrayFromLocalStorage<unknown>(TOOL_VERSIONS_KEY).filter(isToolVersion);
}

export function writeToolVersions(versions: ToolVersion[]): boolean {
  if (!Array.isArray(versions) || !versions.every(isToolVersion)) return false;
  cache.toolVersions = versions;
  markLocalChange();
  void idbSet("toolVersions", versions).then((ok) => {
    if (!ok) tryLocalStorageWrite(TOOL_VERSIONS_KEY, versions);
  });
  return true;
}

// --------------------------------------------------
// ESPAÇO DE TRABALHO
// --------------------------------------------------

export function readToolWorkspace(): ToolWorkspace | null {
  if (cache.toolWorkspace !== undefined) return cache.toolWorkspace;
  return readWorkspaceFromLocalStorage();
}

export function writeToolWorkspace(workspace: ToolWorkspace): boolean {
  if (!isToolWorkspace(workspace)) return false;
  cache.toolWorkspace = workspace;
  markLocalChange();
  void idbSet("toolWorkspace", workspace).then((ok) => {
    if (!ok) tryLocalStorageWrite(TOOL_WORKSPACE_KEY, workspace);
  });
  return true;
}

// --------------------------------------------------
// ESTÚDIO
// --------------------------------------------------

export function readStudio(): StudioLibrary {
  if (cache.studio) return cache.studio;
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(STUDIO_LS_KEY);
      if (raw) return normalizeStudioLibrary(JSON.parse(raw));
    }
  } catch {
    /* ignore */
  }
  return createEmptyLibrary();
}

export function writeStudio(data: StudioLibrary): boolean {
  const normalized = normalizeStudioLibrary(data);
  cache.studio = normalized;
  markLocalChange();
  void idbSet("studio", normalized).then((ok) => {
    if (!ok) tryLocalStorageWrite(STUDIO_LS_KEY, normalized);
  });
  return true;
}

// --------------------------------------------------
// BACKUPS
// --------------------------------------------------

export function createBackupSnapshot(): LetriaBackup {
  return {
    format: "letria-backup",
    version: 1,
    exportedAt: new Date().toISOString(),

    projects: readProjects(),
    drafts: readDrafts(),

    toolWorkspace: readToolWorkspace(),
    toolVersions: readToolVersions(),
    studio: readStudio(),
  };
}

export function parseBackup(text: string): LetriaBackup | null {
  try {
    if (typeof text !== "string" || !text.trim()) {
      return null;
    }

    const value: unknown = JSON.parse(text);

    if (
      !isRecord(value) ||
      value["format"] !== "letria-backup" ||
      value["version"] !== 1 ||
      !Array.isArray(value["projects"]) ||
      !Array.isArray(value["drafts"])
    ) {
      return null;
    }

    // Não descartar silenciosamente projetos inválidos.
    const projects = normalizeProjects(value["projects"]);

    if (projects.length !== value["projects"].length) {
      return null;
    }

    // Não descartar silenciosamente rascunhos inválidos.
    if (!value["drafts"].every(isSavedDraft)) {
      return null;
    }

    const drafts = value["drafts"];

    const rawWorkspace = value["toolWorkspace"];

    let toolWorkspace: ToolWorkspace | null = null;

    if (rawWorkspace !== null && rawWorkspace !== undefined) {
      if (!isToolWorkspace(rawWorkspace)) {
        return null;
      }

      toolWorkspace = {
        tool: rawWorkspace.tool,
        text: rawWorkspace.text,
        instructions: rawWorkspace.instructions,
        output: rawWorkspace.output,
      };
    }

    const rawVersions = value["toolVersions"] ?? [];

    if (!Array.isArray(rawVersions) || !rawVersions.every(isToolVersion)) {
      return null;
    }

    const studio =
      value["studio"] === null || value["studio"] === undefined
        ? null
        : normalizeStudioLibrary(value["studio"]);

    return {
      format: "letria-backup",
      version: 1,

      exportedAt: normalizeDate(value["exportedAt"], new Date().toISOString()),

      projects,
      drafts,
      toolWorkspace,
      toolVersions: rawVersions,
      studio,
    };
  } catch {
    return null;
  }
}

// --------------------------------------------------
// CRIAÇÃO DE RASCUNHOS
// --------------------------------------------------

export function makeSavedDraft(input: Omit<SavedDraft, "id" | "savedAt">): SavedDraft {
  return {
    ...input,
    id: makeId(),
    savedAt: new Date().toISOString(),
  };
}

// --------------------------------------------------
// LIMPEZA DOS DADOS
// --------------------------------------------------

export function clearLocalLetriaData(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    cache.projects = [];
    cache.drafts = [];
    cache.toolVersions = [];
    cache.toolWorkspace = null;
    cache.studio = createEmptyLibrary();
    clearLocalStorageKeys();
    try {
      window.localStorage.removeItem(STUDIO_LS_KEY);
    } catch {
      /* ignore */
    }
    void idbClearAll();
    markLocalChange();
    return true;
  } catch (error) {
    console.error(
      "Letria: erro ao limpar dados locais.",
      error instanceof Error ? error.name : "unknown",
    );
    return false;
  }
}
