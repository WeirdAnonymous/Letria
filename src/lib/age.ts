// Confirmação de maioridade (idade mínima = MIN_AGE em src/lib/ai/lia-safety.ts).
// É só uma declaração (cabeçalho/localStorage/metadata) — qualquer um pode fabricar.
// Não é verificação de documento. Quem realmente barra conteúdo proibido
// é o filtro no servidor + a regra no prompt. No navegador a marca pode ser apagada; quem protege
// de fato é o servidor, que recusa pedidos sem a confirmação e faz a triagem de conteúdo.
// Para quem tem conta, a confirmação também fica salva na conta (user_metadata).
import { getSupabase } from "@/lib/supabase";

export const AGE_KEY = "letria.age-confirmed.v1";

export function isAgeConfirmedLocally() {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(AGE_KEY) === "yes";
  } catch {
    return false;
  }
}

export function rememberAgeLocally() {
  try {
    window.localStorage.setItem(AGE_KEY, "yes");
  } catch {
    // sem armazenamento: a pergunta volta na próxima visita
  }
}

/** Lê/grava a confirmação na conta, se houver sessão. */
export async function syncAgeWithAccount(confirmedNow: boolean): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  try {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return false;
    if (typeof user.user_metadata?.["age_confirmed_at"] === "string") return true;
    if (confirmedNow) {
      await supabase.auth.updateUser({ data: { age_confirmed_at: new Date().toISOString() } });
      return true;
    }
  } catch {
    // sem rede: fica só a confirmação local
  }
  return false;
}
