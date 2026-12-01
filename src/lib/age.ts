import { getSupabase } from "@/lib/supabase";

export type ContentMode = "juvenile" | "adult";
export const CONTENT_MODE_KEY = "letria.content-mode.v2";

function isContentMode(value: unknown): value is ContentMode {
  return value === "juvenile" || value === "adult";
}

export function getStoredContentMode(): ContentMode | null {
  try {
    if (typeof window === "undefined") return null;
    const value = window.localStorage.getItem(CONTENT_MODE_KEY);
    return isContentMode(value) ? value : null;
  } catch {
    return null;
  }
}

export function rememberContentModeLocally(mode: ContentMode) {
  try {
    window.localStorage.setItem(CONTENT_MODE_KEY, mode);
  } catch {
    // O modo será solicitado novamente se o navegador não puder armazená-lo.
  }
}

/**
 * A conta é a fonte preferencial entre dispositivos. A escolha inicial é gravada em uma tabela com inserção única; para visitantes sem conta, fica no armazenamento local.
 * Isso impede a troca acidental pela interface, mas não é verificação de idade:
 * o armazenamento local pode ser alterado pelo próprio titular; contas usam uma linha sem permissão de edição/exclusão.
 */
export async function syncContentModeWithAccount(
  selectedMode: ContentMode | null,
): Promise<ContentMode | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return null;
    const { data: profile, error: readError } = await supabase
      .from("letria_profiles")
      .select("content_mode")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!readError && isContentMode(profile?.content_mode)) return profile.content_mode;

    if (selectedMode) {
      const { error } = await supabase.from("letria_profiles").insert({
        user_id: user.id,
        content_mode: selectedMode,
      });
      if (!error) return selectedMode;
      // Se outra aba gravou primeiro, a escolha já existente prevalece.
      const { data: racedProfile } = await supabase
        .from("letria_profiles")
        .select("content_mode")
        .eq("user_id", user.id)
        .maybeSingle();
      if (isContentMode(racedProfile?.content_mode)) return racedProfile.content_mode;
    }
  } catch {
    // Sem rede, a escolha local continua disponível.
  }
  return null;
}
