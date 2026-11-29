import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// A URL do projeto e a chave "publishable" são públicas por natureza: quem protege
// os dados são as regras de acesso (RLS) criadas no Supabase. Dá para trocar os
// valores pelas variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  "https://gjjjpfnvluuyrtvkhteh.supabase.co";
const SUPABASE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  "sb_publishable_-AU1mQGFtjyIcwFAyAF3KQ_mT47SMkV";

let client: SupabaseClient | null = null;

// Só existe no navegador: no servidor não há sessão de usuário.
export function getSupabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return client;
}
