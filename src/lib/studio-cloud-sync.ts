import type { StudioData } from "@/lib/studio-types";
import { getSupabase } from "@/lib/supabase";

export type StudioCloudState = "local" | "loading" | "synced" | "saving" | "error";

/** Sincroniza o Estúdio em uma tabela isolada, protegida por RLS por usuário. */
export function startStudioCloudSync(
  getData: () => StudioData,
  applyRemote: (data: StudioData) => void,
  onState: (state: StudioCloudState, message?: string) => void,
) {
  const supabase = getSupabase();
  if (!supabase) {
    onState("local", "Nuvem indisponível neste ambiente; os dados continuam salvos neste aparelho.");
    return { scheduleSave: () => undefined, dispose: () => undefined };
  }

  let userId: string | null = null;
  let ready = false;
  let timer: number | undefined;
  let disposed = false;
  let lastCloudUpdatedAt: string | null = null;

  const save = async () => {
    if (!userId || !ready || disposed) return;
    onState("saving", "Salvando o Estúdio na nuvem…");
    try {
      const now = new Date().toISOString();
      const payload = { user_id: userId, data: getData(), updated_at: now };
      if (lastCloudUpdatedAt) {
        const { data: updated, error } = await supabase
          .from("letria_studio_data")
          .update({ data: payload.data, updated_at: now })
          .eq("user_id", userId)
          .eq("updated_at", lastCloudUpdatedAt)
          .select("updated_at");
        if (error) throw error;
        if (!updated?.length) throw new Error("A obra foi alterada em outro dispositivo. Recarregue a página antes de sincronizar para evitar sobrescrever mudanças.");
      } else {
        const { error } = await supabase.from("letria_studio_data").insert(payload);
        if (error) throw error;
      }
      lastCloudUpdatedAt = now;
      onState("synced", `Sincronizado às ${new Date(now).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`);
    } catch (error) {
      onState("error", error instanceof Error ? error.message : "Não foi possível sincronizar o Estúdio.");
    }
  };

  const scheduleSave = () => {
    if (!ready || !userId) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void save(), 1800);
  };

  const load = async (id: string) => {
    userId = id;
    ready = false;
    onState("loading", "Verificando seus projetos na nuvem…");
    try {
      const { data, error } = await supabase
        .from("letria_studio_data")
        .select("data, updated_at")
        .eq("user_id", id)
        .maybeSingle();
      if (error) throw error;
      const localUpdatedAt = Number(localStorage.getItem("letria.studio.updatedAt") ?? 0);
      const cloudUpdatedAt = data?.updated_at ? Date.parse(data.updated_at) : 0;
      lastCloudUpdatedAt = data?.updated_at ?? null;
      if (data?.data && cloudUpdatedAt >= localUpdatedAt) {
        applyRemote(data.data as StudioData);
        localStorage.setItem("letria.studio.v1", JSON.stringify(data.data));
        localStorage.setItem("letria.studio.updatedAt", String(cloudUpdatedAt));
      } else if (data?.data) {
        // O rascunho local é mais recente; envia-o sem descartar o conteúdo local.
        ready = true;
        await save();
      } else {
        ready = true;
        await save();
      }
      ready = true;
      onState("synced", "Estúdio conectado à nuvem.");
    } catch (error) {
      ready = false;
      onState("error", error instanceof Error ? error.message : "Não foi possível carregar o Estúdio da nuvem.");
    }
  };

  const { data: auth } = supabase.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => {
      if (disposed) return;
      if (session?.user) void load(session.user.id);
      else {
        userId = null;
        ready = false;
        onState("local", "Entre na sua conta para sincronizar o Estúdio entre dispositivos.");
      }
    }, 0);
  });
  void supabase.auth.getSession().then(({ data }) => {
    if (disposed) return;
    if (data.session?.user) void load(data.session.user.id);
    else onState("local", "Entre na sua conta para sincronizar o Estúdio entre dispositivos.");
  });

  const onOnline = () => scheduleSave();
  window.addEventListener("online", onOnline);
  return {
    scheduleSave,
    dispose: () => {
      disposed = true;
      window.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
      auth.subscription.unsubscribe();
    },
  };
}
