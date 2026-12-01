// A URL do projeto e a chave "publishable" são públicas por natureza: quem protege
// os dados são as regras de acesso (RLS) criadas no Supabase. Dá para trocar os
// valores pelas variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
export const SUPABASE_URL =
  (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ||
  "https://gjjjpfnvluuyrtvkhteh.supabase.co";
export const SUPABASE_KEY =
  (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ||
  "sb_publishable_-AU1mQGFtjyIcwFAyAF3KQ_mT47SMkV";
