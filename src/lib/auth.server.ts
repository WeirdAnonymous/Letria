import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase-config";

// Se LETRIA_REQUIRE_LOGIN for "true", só quem tem conta consegue usar a Lia.
export function isLoginRequired() {
  const value = (process.env["LETRIA_REQUIRE_LOGIN"] ?? "").trim().toLowerCase();
  return value === "true" || value === "1";
}

// Confere com o Supabase se o token enviado pelo navegador é de uma conta válida.
export type RequestUser = { id: string; ageConfirmed: boolean };

export async function getUserIdFromRequest(request: Request): Promise<string | null> {
  return (await getUserFromRequest(request))?.id ?? null;
}

// A confirmação de idade de quem tem conta fica em user_metadata.age_confirmed_at,
// então vale em todos os aparelhos e não some ao limpar o navegador.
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
      user_metadata?: { age_confirmed_at?: unknown };
    };
    if (typeof user.id !== "string") return null;
    return { id: user.id, ageConfirmed: typeof user.user_metadata?.age_confirmed_at === "string" };
  } catch {
    return null;
  }
}

// Por padrão a API exige a confirmação de maioridade (MIN_AGE em lia-safety.ts).
// LETRIA_REQUIRE_AGE_CONFIRMATION=false desliga.
export function isAgeConfirmationRequired() {
  const value = (process.env["LETRIA_REQUIRE_AGE_CONFIRMATION"] ?? "true").trim().toLowerCase();
  return !(value === "false" || value === "0");
}
