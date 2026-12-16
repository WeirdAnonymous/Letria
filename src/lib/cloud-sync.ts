import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import {
  clearLocalLetriaData,
  createBackupSnapshot,
  hydrateLocalData,
  parseBackup,
  readDrafts,
  readProjects,
  readStudio,
  readToolVersions,
  readToolWorkspace,
  writeDrafts,
  writeProjects,
  writeStudio,
  writeToolVersions,
  writeToolWorkspace,
  type LetriaBackup,
  type WritingProject,
} from "@/lib/local-data";
import {
  DATA_CHANGED_EVENT,
  clearSyncState,
  getChangeCounter,
  readSyncState,
  runApplyingRemote,
  writeSyncState,
} from "@/lib/sync-state";
import { mergeStudioLibraries, normalizeStudioLibrary } from "@/lib/studio-data";

/* ------------------------------------------------------------------ */
/* Estado visível para a interface                                     */
/* ------------------------------------------------------------------ */

export type CloudStatus = {
  ready: boolean;
  email: string | null;
  state: "signed-out" | "idle" | "syncing" | "saved" | "error";
  message: string;
  lastSavedAt: string | null;
  recovery: boolean;
};

export const SERVER_CLOUD_STATUS: CloudStatus = {
  ready: false,
  email: null,
  state: "signed-out",
  message: "",
  lastSavedAt: null,
  recovery: false,
};

let status: CloudStatus = SERVER_CLOUD_STATUS;
const listeners = new Set<() => void>();

function setStatus(patch: Partial<CloudStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((listener) => listener());
}

export function getCloudStatus() {
  return status;
}

export function subscribeCloudStatus(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

type Stamped = { id: string; updatedAt?: string; savedAt?: string; createdAt?: string };

function timestamp(item: Stamped) {
  return Date.parse(item.updatedAt ?? item.savedAt ?? item.createdAt ?? "") || 0;
}

function mergeById<T extends Stamped>(current: T[], incoming: T[]) {
  const merged = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) {
    const previous = merged.get(item.id);
    if (!previous || timestamp(item) >= timestamp(previous)) merged.set(item.id, item);
  }
  return [...merged.values()];
}

function isPristineProject(project: WritingProject) {
  const memoryEmpty = Object.values(project.memory).every((value) => !value.trim());
  return project.messages.length <= 1 && memoryEmpty && project.versions.length === 0;
}

function hasLocalData() {
  const studio = readStudio();
  const hasStudioContent = studio.libraryItems.some((item) => !item.deletedAt) || studio.works.some(
    (work) =>
      work.chapters.some((c) => c.content.trim()) ||
      work.characters.length > 0 ||
      work.world.length > 0 ||
      work.timeline.length > 0 ||
      (work.title && work.title !== "Minha primeira obra"),
  );
  return (
    readProjects().some((project) => !isPristineProject(project)) ||
    readDrafts().length > 0 ||
    readToolVersions().length > 0 ||
    Boolean(readToolWorkspace()?.text.trim()) ||
    hasStudioContent
  );
}

function stableStringify(value: unknown) {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      return Object.fromEntries(
        Object.entries(item as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
      );
    }
    return item;
  });
}

function localFingerprint() {
  return stableStringify([
    readProjects(),
    readDrafts(),
    readToolWorkspace(),
    readToolVersions(),
    readStudio(),
  ]);
}

function pickNewerStudio(local: LetriaBackup, cloud: LetriaBackup) {
  const localStudio = local.studio;
  const cloudStudio = cloud.studio;
  if (!localStudio) return cloudStudio ? normalizeStudioLibrary(cloudStudio) : null;
  if (!cloudStudio) return normalizeStudioLibrary(localStudio);
  return mergeStudioLibraries(
    normalizeStudioLibrary(localStudio),
    normalizeStudioLibrary(cloudStudio),
  );
}

function mergeBackups(local: LetriaBackup, cloud: LetriaBackup): LetriaBackup {
  // Um projeto vazio criado automaticamente neste aparelho não deve se misturar
  // com os projetos reais que já estão na nuvem.
  const localProjects =
    cloud.projects.length > 0
      ? local.projects.filter((project) => !isPristineProject(project))
      : local.projects;
  return {
    ...cloud,
    projects: mergeById(localProjects, cloud.projects),
    drafts: mergeById(local.drafts, cloud.drafts),
    toolVersions: mergeById(local.toolVersions, cloud.toolVersions),
    toolWorkspace: local.toolWorkspace ?? cloud.toolWorkspace,
    studio: pickNewerStudio(local, cloud),
  };
}

function applyBackup(backup: LetriaBackup) {
  return runApplyingRemote(() => {
    const results = [
      writeProjects(backup["projects"]),
      writeDrafts(backup["drafts"]),
      writeToolVersions(backup["toolVersions"]),
      backup["toolWorkspace"] ? writeToolWorkspace(backup["toolWorkspace"]) : true,
      backup["studio"] ? writeStudio(backup["studio"]) : true,
    ];
    return results.every(Boolean);
  });
}

function reloadOnce() {
  try {
    const last = Number(window.sessionStorage.getItem("letria.sync.reload") ?? "0");
    if (Date.now() - last < 20_000) return false;
    window.sessionStorage.setItem("letria.sync.reload", String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

function describeError(error: unknown) {
  const record = (error && typeof error === "object" ? error : {}) as {
    message?: unknown;
    code?: unknown;
  };
  const message =
    error instanceof Error
      ? error.message
      : typeof record.message === "string"
        ? record.message
        : "";
  const code = typeof record.code === "string" ? record.code : "";
  if (code === "42P01" || code === "PGRST205" || /does not exist|schema cache/i.test(message)) {
    return "A tabela da nuvem ainda não foi criada no Supabase.";
  }
  if (/failed to fetch|network|load failed/i.test(message)) {
    return "Sem conexão. Tento de novo quando a internet voltar.";
  }
  if (/jwt|token/i.test(message)) return "A sessão expirou. Entre de novo.";
  return message || "Não consegui sincronizar agora.";
}

/* ------------------------------------------------------------------ */
/* Leitura e escrita na nuvem                                          */
/* ------------------------------------------------------------------ */

type CloudRow = { data: unknown; updated_at: string };
type ReconcileResult = { reload: boolean; needsPush: boolean };

async function reconcile(userId: string): Promise<ReconcileResult> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("O Supabase não está disponível neste ambiente.");

  let state = readSyncState();
  let forceReload = false;

  // Dados deste aparelho que pertenciam a outra conta não devem ir para esta.
  if (state.userId && state.userId !== userId && !state.dirty) {
    clearLocalLetriaData();
    clearSyncState();
    state = { dirty: false };
    forceReload = true;
  }
  const sameUser = state.userId === userId;

  // Consulta barata primeiro: se nada mudou, não baixa os dados de novo.
  const head = await supabase
    .from("letria_data")
    .select("updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (head.error) throw head.error;
  if (
    head.data &&
    sameUser &&
    !state.dirty &&
    (head.data as { updated_at: string }).updated_at === state.cloudUpdatedAt
  ) {
    return { reload: forceReload, needsPush: false };
  }

  let row: CloudRow | null = null;
  if (head.data) {
    const full = await supabase
      .from("letria_data")
      .select("data, updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (full.error) throw full.error;
    row = full.data as CloudRow | null;
  }

  if (!row) {
    const needsPush = hasLocalData();
    writeSyncState({ userId, dirty: needsPush });
    return { reload: forceReload, needsPush };
  }

  const cloudBackup = parseBackup(JSON.stringify(row.data));
  if (!cloudBackup) throw new Error("Os dados salvos na nuvem estão em um formato inesperado.");

  const firstSync = !sameUser || !state.cloudUpdatedAt;
  const before = localFingerprint();

  if (state.dirty || firstSync) {
    if (!applyBackup(mergeBackups(createBackupSnapshot(), cloudBackup))) {
      throw new Error("Os dados não couberam no armazenamento deste aparelho.");
    }
    writeSyncState({ userId, cloudUpdatedAt: row.updated_at, dirty: true });
    return { reload: forceReload || localFingerprint() !== before, needsPush: true };
  }

  if (row.updated_at !== state.cloudUpdatedAt) {
    if (!applyBackup(cloudBackup)) {
      throw new Error("Os dados não couberam no armazenamento deste aparelho.");
    }
    writeSyncState({ userId, cloudUpdatedAt: row.updated_at, dirty: false });
    return { reload: forceReload || localFingerprint() !== before, needsPush: false };
  }

  return { reload: forceReload, needsPush: false };
}

async function pushCloud(userId: string, attempt = 0): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const counter = getChangeCounter();
  const backup = createBackupSnapshot();
  const now = new Date().toISOString();
  const state = readSyncState();
  let updatedAt = "";

  if (state.userId === userId && state.cloudUpdatedAt) {
    // Só atualiza se ninguém mexeu na nuvem desde a última vez que este aparelho a viu.
    const { data, error } = await supabase
      .from("letria_data")
      .update({ data: backup, updated_at: now })
      .eq("user_id", userId)
      .eq("updated_at", state.cloudUpdatedAt)
      .select("updated_at");
    if (error) throw error;
    if (!data || data.length === 0) {
      if (attempt >= 2)
        throw new Error("Os dados mudaram em outro aparelho. Tente sincronizar de novo.");
      const result = await reconcile(userId);
      if (result.reload && reloadOnce()) return;
      return pushCloud(userId, attempt + 1);
    }
    updatedAt = (data[0] as { updated_at: string }).updated_at;
  } else {
    const { data, error } = await supabase
      .from("letria_data")
      .insert({ user_id: userId, data: backup, updated_at: now })
      .select("updated_at")
      .single();
    if (error) {
      if ((error as { code?: string }).code === "23505" && attempt < 2) {
        // Já existe uma linha na nuvem: junta os dados e tenta de novo.
        writeSyncState({ userId, dirty: true });
        const result = await reconcile(userId);
        if (result.reload && reloadOnce()) return;
        return pushCloud(userId, attempt + 1);
      }
      throw error;
    }
    updatedAt = (data as { updated_at: string }).updated_at;
  }

  // Se algo mudou enquanto enviava, continua marcado como pendente.
  writeSyncState({ userId, cloudUpdatedAt: updatedAt, dirty: getChangeCounter() !== counter });
}

/* ------------------------------------------------------------------ */
/* Ciclo de sincronização                                              */
/* ------------------------------------------------------------------ */

let queue: Promise<void> = Promise.resolve();
function enqueue(task: () => Promise<void>) {
  queue = queue.then(task).catch(() => undefined);
  return queue;
}

async function runSync(userId: string) {
  setStatus({ state: "syncing", message: "Sincronizando…" });
  try {
    const result = await reconcile(userId);
    if (result.reload && reloadOnce()) return;
    if (result.needsPush || readSyncState().dirty) await pushCloud(userId);
    setStatus({ state: "saved", message: "", lastSavedAt: new Date().toISOString() });
  } catch (error) {
    setStatus({ state: "error", message: describeError(error) });
  }
}

async function flush(userId: string) {
  if (!readSyncState().dirty) return;
  setStatus({ state: "syncing", message: "Salvando na nuvem…" });
  try {
    await pushCloud(userId);
    setStatus({ state: "saved", message: "", lastSavedAt: new Date().toISOString() });
  } catch (error) {
    setStatus({ state: "error", message: describeError(error) });
  }
}

let currentUserId: string | null = null;
let stopAuto: (() => void) | null = null;

function startAuto(userId: string) {
  stopAuto?.();
  let timer: number | undefined;

  const flushSoon = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void enqueue(() => flush(userId)), 2500);
  };
  const flushNow = () => {
    window.clearTimeout(timer);
    void enqueue(() => flush(userId));
  };
  const onVisibility = () => {
    if (document.visibilityState === "hidden") flushNow();
    else void enqueue(() => runSync(userId));
  };

  window.addEventListener(DATA_CHANGED_EVENT, flushSoon);
  window.addEventListener("online", flushNow);
  window.addEventListener("pagehide", flushNow);
  document.addEventListener("visibilitychange", onVisibility);

  stopAuto = () => {
    window.clearTimeout(timer);
    window.removeEventListener(DATA_CHANGED_EVENT, flushSoon);
    window.removeEventListener("online", flushNow);
    window.removeEventListener("pagehide", flushNow);
    document.removeEventListener("visibilitychange", onVisibility);
    stopAuto = null;
  };

  void enqueue(() => runSync(userId));
}

function handleUser(user: User | null) {
  if (!user) {
    stopAuto?.();
    currentUserId = null;
    setStatus({
      ready: true,
      email: null,
      state: "signed-out",
      message: "",
      lastSavedAt: null,
      recovery: false,
    });
    return;
  }
  if (user.id === currentUserId) {
    setStatus({ ready: true, email: user.email ?? null });
    return;
  }
  currentUserId = user.id;
  setStatus({ ready: true, email: user.email ?? null, state: "idle", message: "" });
  startAuto(user.id);
}

let initialized = false;

export function initCloudSync() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  void (async () => {
    await hydrateLocalData();
    const supabase = getSupabase();
    if (!supabase) {
      setStatus({ ready: true });
      return;
    }
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setStatus({ recovery: true });
      // Adia a chamada: não se deve usar o Supabase de dentro deste callback.
      window.setTimeout(() => handleUser(session?.user ?? null), 0);
    });
    const { data } = await supabase.auth.getSession();
    handleUser(data.session?.user ?? null);
  })();
}

export function syncNow() {
  if (!currentUserId) return Promise.resolve();
  const userId = currentUserId;
  return enqueue(() => runSync(userId));
}

/* ------------------------------------------------------------------ */
/* Histórico de versões na nuvem (letria_data_history)                  */
/* ------------------------------------------------------------------ */

export type CloudHistoryEntry = {
  id: number;
  savedAt: string;
  /** Resumo legível: quantos projetos, se tem estúdio, etc. */
  summary: string;
};

function summarizeBackupData(raw: unknown): string {
  const backup = typeof raw === "object" && raw ? (raw as Record<string, unknown>) : {};
  const projects = Array.isArray(backup["projects"]) ? backup["projects"].length : 0;
  const hasStudio = Boolean(backup["studio"]);
  const drafts = Array.isArray(backup["drafts"]) ? backup["drafts"].length : 0;
  const parts = [`${projects} projeto${projects === 1 ? "" : "s"}`];
  if (drafts) parts.push(`${drafts} rascunho${drafts === 1 ? "" : "s"}`);
  if (hasStudio) parts.push("Estúdio");
  return parts.join(" · ");
}

/** Lista até 5 versões anteriores salvas automaticamente na nuvem. */
export async function listCloudHistory(): Promise<CloudHistoryEntry[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return [];
  const { data, error } = await supabase
    .from("letria_data_history")
    .select("id, saved_at, data")
    .eq("user_id", user.id)
    .order("saved_at", { ascending: false })
    .limit(5);
  if (error || !data) {
    console.error("Letria: não li o histórico da nuvem.", error?.message);
    return [];
  }
  return data.map((row) => ({
    id: Number(row.id),
    savedAt: String(row.saved_at),
    summary: summarizeBackupData(row.data),
  }));
}

/**
 * Restaura uma versão do histórico sobre os dados locais e dispara sync.
 * Confirmação fica a cargo da UI.
 */
export async function restoreCloudHistory(id: number): Promise<{ ok: boolean; message: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: "Conta ou Supabase indisponível." };
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { ok: false, message: "Entre na conta para restaurar versões." };

  const { data, error } = await supabase
    .from("letria_data_history")
    .select("data")
    .eq("user_id", user.id)
    .eq("id", id)
    .maybeSingle();

  if (error || !data?.data) {
    return { ok: false, message: "Não encontrei essa versão na nuvem." };
  }

  // O histórico guarda o JSON do backup (ou o payload bruto de letria_data).
  const raw = data.data;
  let backup: LetriaBackup | null = null;
  if (typeof raw === "string") {
    backup = parseBackup(raw);
  } else if (raw && typeof raw === "object") {
    const asRecord = raw as Record<string, unknown>;
    if (asRecord["format"] === "letria-backup") {
      backup = parseBackup(JSON.stringify(raw));
    } else if (asRecord["data"] && typeof asRecord["data"] === "object") {
      backup = parseBackup(JSON.stringify(asRecord["data"]));
    } else {
      // Payload direto: tenta embrulhar como backup.
      backup = parseBackup(
        JSON.stringify({
          format: "letria-backup",
          version: 1,
          exportedAt: new Date().toISOString(),
          projects: asRecord["projects"] ?? [],
          drafts: asRecord["drafts"] ?? [],
          toolWorkspace: asRecord["toolWorkspace"] ?? null,
          toolVersions: asRecord["toolVersions"] ?? [],
          studio: asRecord["studio"] ?? null,
        }),
      );
    }
  }

  if (!backup) {
    return { ok: false, message: "Essa versão está em formato que não consegui ler." };
  }

  const applied = applyBackup(backup);
  if (!applied) {
    return { ok: false, message: "Falha ao aplicar a versão neste aparelho." };
  }
  if (currentUserId) {
    await enqueue(() => runSync(currentUserId!));
  }
  return { ok: true, message: "Versão restaurada. Os dados locais foram atualizados." };
}

/* ------------------------------------------------------------------ */
/* Conta: entrar, criar conta e sair                                   */
/* ------------------------------------------------------------------ */

function translateAuthError(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : typeof (error as { message?: unknown } | null)?.message === "string"
        ? String((error as { message: string }).message)
        : "";
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/already registered|already been registered/i.test(message)) {
    return "Já existe uma conta com esse e-mail. Tente entrar.";
  }
  if (/at least \d+ characters/i.test(message))
    return "A senha precisa ter pelo menos 6 caracteres.";
  if (/email not confirmed/i.test(message)) return "Esse e-mail ainda não foi confirmado.";
  if (/rate limit|too many/i.test(message))
    return "Muitas tentativas. Espere um pouco e tente de novo.";
  if (/invalid.*email|unable to validate email/i.test(message)) return "E-mail inválido.";
  if (/provider is not enabled|unsupported provider/i.test(message)) {
    return "O login com Google ainda não está ativado no Supabase.";
  }
  if (/different from the old password/i.test(message))
    return "A nova senha precisa ser diferente da antiga.";
  if (/weak|easy to guess|pwned/i.test(message)) return "Essa senha é fraca demais. Escolha outra.";
  if (/signups? not allowed/i.test(message)) return "Novos cadastros estão desativados no momento.";
  if (/failed to fetch|network|load failed/i.test(message))
    return "Sem conexão. Verifique a internet e tente de novo.";
  return "Não consegui concluir agora. Tente de novo.";
}

export async function signInWithPassword(email: string, password: string) {
  const supabase = getSupabase();
  if (!supabase) return "Não foi possível entrar neste ambiente.";
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? translateAuthError(error) : null;
}

export async function signUpWithPassword(email: string, password: string) {
  const supabase = getSupabase();
  if (!supabase)
    return { error: "Não foi possível criar a conta neste ambiente.", needsConfirmation: false };
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: translateAuthError(error), needsConfirmation: false };
  return { error: null, needsConfirmation: !data.session };
}

export async function signOutFromAccount(
  options: { force?: boolean } = {},
): Promise<"done" | "unsaved"> {
  const supabase = getSupabase();
  if (!supabase) return "done";
  const userId = currentUserId;
  if (userId) {
    await enqueue(() => flush(userId));
    if (readSyncState().dirty && !options.force) return "unsaved";
  }
  const keepLocal = Boolean(userId) && readSyncState().dirty;
  stopAuto?.();
  await supabase.auth.signOut();
  if (!keepLocal) {
    clearLocalLetriaData();
    clearSyncState();
  }
  window.location.reload();
  return "done";
}

export async function signInWithGoogle() {
  const supabase = getSupabase();
  if (!supabase) return "Não foi possível entrar neste ambiente.";
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin },
  });
  return error ? translateAuthError(error) : null;
}

export async function requestPasswordReset(email: string) {
  const supabase = getSupabase();
  if (!supabase) return "Não foi possível enviar o e-mail neste ambiente.";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  return error ? translateAuthError(error) : null;
}

export async function updatePassword(password: string) {
  const supabase = getSupabase();
  if (!supabase) return "Não foi possível alterar a senha neste ambiente.";
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return translateAuthError(error);
  setStatus({ recovery: false });
  return null;
}
