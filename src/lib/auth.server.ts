import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase-config";

// Se LETRIA_REQUIRE_LOGIN for "true", só quem tem conta consegue usar a Lia.
export function isLoginRequired() {
  const value = (process.env.LETRIA_REQUIRE_LOGIN ?? "").trim().toLowerCase();
  return value === "true" || value === "1";
}

// Confere com o Supabase se o token enviado pelo navegador é de uma conta válida.
export async function getUserIdFromRequest(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token.length > 4096) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const user = (await response.json()) as { id?: unknown };
    return typeof user.id === "string" ? user.id : null;
  } catch {
    return null;
  }
}
