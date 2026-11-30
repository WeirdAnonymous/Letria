import { MODES, type ModeId } from "@/lib/letria-prompts";
import { markLocalChange } from "@/lib/sync-state";

export const MAX_INPUT_CHARS = 200_000;
export const DAILY_WORD_GOAL_DEFAULT = 500;
const PROJECTS_KEY = "letria.projects.v1";
const DRAFTS_KEY = "letria.drafts.v1";
const TOOL_WORKSPACE_KEY = "letria.tools-workspace.v1";
const TOOL_VERSIONS_KEY = "letria.tool-versions.v1";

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
  dailyWordGoal: number;
  dailyWordProgress: DailyWordProgress;
  versions: TextVersion[];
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
};

export const EMPTY_MEMORY: ProjectMemory = {
  style: "",
  synopsis: "",
  world: "",
  characters: "",
  continuity: "",
};

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createId() {
  return makeId();
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createProject(title = "Nova história", mode: ModeId = "assistente"): WritingProject {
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
    dailyWordGoal: DAILY_WORD_GOAL_DEFAULT,
    dailyWordProgress: { date: localDateKey(), words: 0 },
    versions: [],
  };
}

function readArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

export function readProjects(): WritingProject[] {
  return normalizeProjects(readArray<unknown>(PROJECTS_KEY));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizeProjects(values: unknown[]): WritingProject[] {
  return values.flatMap((value) => {
    if (
      !isRecord(value) ||
      typeof value.id !== "string" ||
      typeof value.title !== "string" ||
      !Array.isArray(value.messages)
    ) {
      return [];
    }
    const mode =
      typeof value.mode === "string" && Object.prototype.hasOwnProperty.call(MODES, value.mode)
        ? (value.mode as ModeId)
        : "assistente";
    const memory = isRecord(value.memory) ? value.memory : {};
    const progress = isRecord(value.dailyWordProgress) ? value.dailyWordProgress : {};
    const messages = value.messages.filter(
      (message): message is StoredMessage =>
        isRecord(message) &&
        typeof message.id === "string" &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string",
    );
    const versions = Array.isArray(value.versions)
      ? value.versions.filter(
          (version): version is TextVersion =>
            isRecord(version) &&
            typeof version.id === "string" &&
            typeof version.createdAt === "string" &&
            typeof version.prompt === "string" &&
            typeof version.content === "string",
        )
      : [];

    return [
      {
        id: value.id,
        title: value.title,
        createdAt: typeof value.createdAt === "string" ? value.createdAt : new Date().toISOString(),
        updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString(),
        mode,
        messages,
        memory: {
          style: typeof memory.style === "string" ? memory.style : "",
          synopsis: typeof memory.synopsis === "string" ? memory.synopsis : "",
          world: typeof memory.world === "string" ? memory.world : "",
          characters: typeof memory.characters === "string" ? memory.characters : "",
          continuity: typeof memory.continuity === "string" ? memory.continuity : "",
        },
        pinned: value.pinned === true,
        creativity:
          typeof value.creativity === "number" && Number.isFinite(value.creativity)
            ? Math.max(0, Math.min(100, value.creativity))
            : 60,
        dailyWordGoal:
          typeof value.dailyWordGoal === "number" && Number.isFinite(value.dailyWordGoal)
            ? Math.max(1, Math.min(100_000, Math.round(value.dailyWordGoal)))
            : DAILY_WORD_GOAL_DEFAULT,
        dailyWordProgress: {
          date: typeof progress.date === "string" ? progress.date : localDateKey(),
          words: typeof progress.words === "number" && Number.isFinite(progress.words) ? Math.max(0, progress.words) : 0,
        },
        versions: versions.slice(0, 100),
      },
    ];
  });
}

export function writeProjects(projects: WritingProject[]) {
  if (typeof window === "undefined") return false;
  try {
    const json = JSON.stringify(projects);
    if (window.localStorage.getItem(PROJECTS_KEY) !== json) {
      window.localStorage.setItem(PROJECTS_KEY, json);
      markLocalChange();
    }
    return true;
  } catch {
    return false;
  }
}

export function readDrafts(): SavedDraft[] {
  return readArray<SavedDraft>(DRAFTS_KEY);
}

export function writeDrafts(drafts: SavedDraft[]) {
  if (typeof window === "undefined") return false;
  try {
    const json = JSON.stringify(drafts);
    if (window.localStorage.getItem(DRAFTS_KEY) !== json) {
      window.localStorage.setItem(DRAFTS_KEY, json);
      markLocalChange();
    }
    return true;
  } catch {
    return false;
  }
}

export function readToolVersions(): ToolVersion[] {
  return readArray<ToolVersion>(TOOL_VERSIONS_KEY).filter(
    (version) =>
      typeof version.id === "string" &&
      typeof version.createdAt === "string" &&
      typeof version.tool === "string" &&
      typeof version.text === "string" &&
      typeof version.instructions === "string" &&
      typeof version.output === "string",
  );
}

export function writeToolVersions(versions: ToolVersion[]) {
  if (typeof window === "undefined") return false;
  try {
    const json = JSON.stringify(versions);
    if (window.localStorage.getItem(TOOL_VERSIONS_KEY) !== json) {
      window.localStorage.setItem(TOOL_VERSIONS_KEY, json);
      markLocalChange();
    }
    return true;
  } catch {
    return false;
  }
}

export function readToolWorkspace(): ToolWorkspace | null {
  if (typeof window === "undefined") return null;
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(TOOL_WORKSPACE_KEY) ?? "null");
    if (!value || typeof value !== "object") return null;
    const workspace = value as Partial<ToolWorkspace>;
    if (
      typeof workspace.tool !== "string" ||
      typeof workspace.text !== "string" ||
      typeof workspace.instructions !== "string" ||
      typeof workspace.output !== "string"
    ) {
      return null;
    }
    return {
      tool: workspace.tool,
      text: workspace.text,
      instructions: workspace.instructions,
      output: workspace.output,
    };
  } catch {
    return null;
  }
}

export function writeToolWorkspace(workspace: ToolWorkspace) {
  if (typeof window === "undefined") return false;
  try {
    const json = JSON.stringify(workspace);
    if (window.localStorage.getItem(TOOL_WORKSPACE_KEY) !== json) {
      window.localStorage.setItem(TOOL_WORKSPACE_KEY, json);
      markLocalChange();
    }
    return true;
  } catch {
    return false;
  }
}

export function createBackupSnapshot(): LetriaBackup {
  return {
    format: "letria-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    projects: readProjects(),
    drafts: readDrafts(),
    toolWorkspace: readToolWorkspace(),
    toolVersions: readToolVersions(),
  };
}

export function parseBackup(text: string): LetriaBackup | null {
  try {
    const value: unknown = JSON.parse(text);
    if (
      !isRecord(value) ||
      value.format !== "letria-backup" ||
      value.version !== 1 ||
      !Array.isArray(value.projects) ||
      !Array.isArray(value.drafts)
    ) {
      return null;
    }
    const drafts = value.drafts.filter(
      (draft): draft is SavedDraft =>
        isRecord(draft) &&
        typeof draft.id === "string" &&
        typeof draft.title === "string" &&
        typeof draft.tool === "string" &&
        typeof draft.text === "string" &&
        typeof draft.instructions === "string" &&
        typeof draft.output === "string" &&
        typeof draft.savedAt === "string",
    );
    const rawWorkspace = value.toolWorkspace;
    const toolWorkspace =
      isRecord(rawWorkspace) &&
      typeof rawWorkspace.tool === "string" &&
      typeof rawWorkspace.text === "string" &&
      typeof rawWorkspace.instructions === "string" &&
      typeof rawWorkspace.output === "string"
        ? {
            tool: rawWorkspace.tool,
            text: rawWorkspace.text,
            instructions: rawWorkspace.instructions,
            output: rawWorkspace.output,
          }
        : null;
    const toolVersions = Array.isArray(value.toolVersions)
      ? value.toolVersions.filter(
          (version): version is ToolVersion =>
            isRecord(version) &&
            typeof version.id === "string" &&
            typeof version.createdAt === "string" &&
            typeof version.tool === "string" &&
            typeof version.text === "string" &&
            typeof version.instructions === "string" &&
            typeof version.output === "string",
        )
      : [];
    return {
      format: "letria-backup",
      version: 1,
      exportedAt: typeof value.exportedAt === "string" ? value.exportedAt : new Date().toISOString(),
      projects: normalizeProjects(value.projects),
      drafts,
      toolWorkspace,
      toolVersions,
    };
  } catch {
    return null;
  }
}

export function makeSavedDraft(input: Omit<SavedDraft, "id" | "savedAt">): SavedDraft {
  return { ...input, id: makeId(), savedAt: new Date().toISOString() };
}

export function clearLocalLetriaData() {
  if (typeof window === "undefined") return;
  for (const key of [PROJECTS_KEY, DRAFTS_KEY, TOOL_WORKSPACE_KEY, TOOL_VERSIONS_KEY]) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignora
    }
  }
}
