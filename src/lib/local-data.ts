import type { ModeId } from "@/lib/letria-prompts";

export const MAX_INPUT_CHARS = 200_000;
const PROJECTS_KEY = "letria.projects.v1";
const DRAFTS_KEY = "letria.drafts.v1";
const TOOL_WORKSPACE_KEY = "letria.tools-workspace.v1";

export type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: string;
};

export type ProjectMemory = {
  synopsis: string;
  world: string;
  characters: string;
  continuity: string;
};

export type WritingProject = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  mode: ModeId;
  messages: StoredMessage[];
  memory: ProjectMemory;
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

export const EMPTY_MEMORY: ProjectMemory = {
  synopsis: "",
  world: "",
  characters: "",
  continuity: "",
};

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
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
          "Olá! Seja muito bem-vindo ao Letria! Que bom ter você por aqui. Já tem alguma ideia em mente ou gostaria de descobrir o que podemos criar juntos?",
      },
    ],
    memory: { ...EMPTY_MEMORY },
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
  return readArray<WritingProject>(PROJECTS_KEY);
}

export function writeProjects(projects: WritingProject[]) {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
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
    window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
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
    window.localStorage.setItem(TOOL_WORKSPACE_KEY, JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

export function makeSavedDraft(input: Omit<SavedDraft, "id" | "savedAt">): SavedDraft {
  return { ...input, id: makeId(), savedAt: new Date().toISOString() };
}
