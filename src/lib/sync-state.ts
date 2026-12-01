// Estado local da sincronização com a nuvem (Supabase).
// Guarda se existem mudanças ainda não enviadas ("dirty") e qual foi a última
// versão da nuvem que este aparelho viu.

export const DATA_CHANGED_EVENT = "letria:data-changed";
const SYNC_STATE_KEY = "letria.sync.v1";

export type SyncState = {
  userId?: string | undefined;
  cloudUpdatedAt?: string | undefined;
  dirty: boolean;
};

let applyingRemote = 0;
let changeCounter = 0;

export function readSyncState(): SyncState {
  if (typeof window === "undefined") return { dirty: false };
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SYNC_STATE_KEY) ?? "null");
    if (!value || typeof value !== "object") return { dirty: false };
    const record = value as Record<string, unknown>;
    return {
      userId: typeof record["userId"] === "string" ? record["userId"] : undefined,
      cloudUpdatedAt:
        typeof record["cloudUpdatedAt"] === "string" ? record["cloudUpdatedAt"] : undefined,
      dirty: record["dirty"] === true,
    };
  } catch {
    return { dirty: false };
  }
}

export function writeSyncState(state: SyncState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SYNC_STATE_KEY, JSON.stringify(state));
  } catch {
    // Sem espaço: a sincronização segue funcionando só com o estado em memória.
  }
}

export function clearSyncState() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SYNC_STATE_KEY);
  } catch {
    // ignora
  }
}

export function getChangeCounter() {
  return changeCounter;
}

// Escritas feitas pela própria sincronização não contam como "mudança local".
export function runApplyingRemote<T>(fn: () => T): T {
  applyingRemote += 1;
  try {
    return fn();
  } finally {
    applyingRemote -= 1;
  }
}

export function markLocalChange() {
  if (typeof window === "undefined" || applyingRemote > 0) return;
  changeCounter += 1;
  const state = readSyncState();
  if (!state.dirty) writeSyncState({ ...state, dirty: true });
  window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}
