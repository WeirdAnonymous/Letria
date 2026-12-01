import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase-config";

// Se LETRIA_REQUIRE_LOGIN for "true", só quem tem conta consegue usar a Lia.
export function isLoginRequired() {
  const value = (process.env["LETRIA_REQUIRE_LOGIN"] ?? "").trim().toLowerCase();
  return value === "true" || value === "1";
}

// Confere com o Supabase se o token enviado pelo navegador é de uma conta válida.
export type ContentMode = "juvenile" | "adult";
export type RequestUser = { id: string; contentMode: ContentMode | null };

export async function getUserIdFromRequest(request: Request): Promise<string | null> {
  return (await getUserFromRequest(request))?.id ?? null;
}

// O modo da conta é lido da tabela letria_profiles, protegida por RLS.
export async function getUserFromRequest(request: Request): Promise<RequestUser | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token.length > 4096) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const user = (await response.json()) as {
      id?: unknown;
    };
    if (typeof user.id !== "string") return null;

    // A linha de perfil é a fonte autoritativa e não pode ser editada/excluída
    // pelo usuário depois de criada (RLS da migração letria_profiles).
    const profileResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/letria_profiles?select=content_mode&user_id=eq.${encodeURIComponent(user.id)}`,
      {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (profileResponse.ok) {
      const profiles = (await profileResponse.json()) as Array<{ content_mode?: unknown }>;
      const mode = profiles[0]?.content_mode;
      if (mode === "juvenile" || mode === "adult") return { id: user.id, contentMode: mode };
    }

    return { id: user.id, contentMode: null };
  } catch {
    return null;
  }
}
