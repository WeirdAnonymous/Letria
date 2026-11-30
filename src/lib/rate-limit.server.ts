// Limite diário de pedidos à Lia.
// Com SUPABASE_SERVICE_ROLE_KEY definida, o contador fica no Supabase (tabela letria_usage),
// compartilhado entre instâncias e preservado em reinícios. Sem ela, cai para um contador
// em memória por instância (só para desenvolvimento) e avisa no log.
import { SUPABASE_URL } from "@/lib/supabase-config";

type Usage = { date: string; count: number };
const memoryUsage = new Map<string, Usage>();
const active = new Map<string, number>();
let warned = false;

export function configuredDailyLimit() {
  const value = Number(process.env["LETRIA_DAILY_LIMIT_PER_VISITOR"] ?? 500);
  return Number.isInteger(value) && value > 0 ? value : 500;
}

function serviceKey() {
  return process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";
}

export function consumeInMemory(visitor: string, limit: number, now = new Date()) {
  const date = now.toISOString().slice(0, 10);
  const current = memoryUsage.get(visitor);
  if (current?.date === date && current.count >= limit)
    return { allowed: false, limit, remaining: 0 };
  const count = current?.date === date ? current.count + 1 : 1;
  memoryUsage.set(visitor, { date, count });
  if (memoryUsage.size > 20_000) {
    for (const [key, value] of memoryUsage) if (value.date !== date) memoryUsage.delete(key);
  }
  return { allowed: true, limit, remaining: Math.max(0, limit - count) };
}

async function rpc(name: string, args: Record<string, unknown>) {
  const key = serviceKey();
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`rpc ${name} ${response.status}`);
  return response.status === 204 ? null : response.json();
}

export async function consumeDailyRequest(visitor: string, inputChars = 0) {
  const limit = configuredDailyLimit();
  if (!serviceKey()) {
    if (!warned) {
      warned = true;
      console.warn(
        "letria: SUPABASE_SERVICE_ROLE_KEY ausente; limite diário em memória (por instância).",
      );
    }
    return consumeInMemory(visitor, limit);
  }
  try {
    const rows = (await rpc("letria_consume_request", {
      p_key: visitor,
      p_limit: limit,
      p_input_chars: inputChars,
    })) as { allowed: boolean; used: number }[];
    const row = rows?.[0];
    if (!row) throw new Error("rpc vazio");
    return { allowed: row.allowed, limit, remaining: Math.max(0, limit - row.used) };
  } catch (error) {
    // Se o contador compartilhado falhar, não derruba a Lia: usa o da instância.
    console.error(
      "letria rate limit store error",
      error instanceof Error ? error.message : "unknown",
    );
    return consumeInMemory(visitor, limit);
  }
}

export async function recordOutput(visitor: string, outputChars: number) {
  if (!serviceKey() || outputChars <= 0) return;
  await rpc("letria_record_output", { p_key: visitor, p_output_chars: outputChars }).catch(
    () => undefined,
  );
}

/** Reserva uma vaga de geração simultânea; devolve a função que libera a vaga. */
export function acquireSlot(visitor: string, max: number): (() => void) | null {
  const current = active.get(visitor) ?? 0;
  if (current >= max) return null;
  active.set(visitor, current + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (active.get(visitor) ?? 1) - 1;
    if (left <= 0) active.delete(visitor);
    else active.set(visitor, left);
  };
}

/**
 * Endereço do visitante. Cabeçalhos como x-forwarded-for podem ser forjados pelo cliente,
 * então: se LETRIA_TRUSTED_IP_HEADER estiver definido (ex.: "cf-connecting-ip"), só ele vale.
 * Sem configuração, usa cf-connecting-ip / x-real-ip (definidos pelo proxy) e, por último,
 * o item MAIS À DIREITA de x-forwarded-for, que é o adicionado pelo proxy mais próximo.
 */
let warnedUnknownIp = false;

export function getVisitorKey(request: Request) {
  const trusted = (process.env["LETRIA_TRUSTED_IP_HEADER"] ?? "").trim().toLowerCase();
  let address: string | null | undefined;
  if (trusted) {
    const value = request.headers.get(trusted);
    address = trusted === "x-forwarded-for" ? value?.split(",").pop()?.trim() : value?.trim();
  } else {
    // Na Vercel o cabeçalho confiável é x-real-ip. cf-connecting-ip pode ser
    // enviado pelo cliente e não deve ser a primeira escolha fora da Cloudflare.
    address =
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("cf-connecting-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  }
  if (!address && !warnedUnknownIp) {
    warnedUnknownIp = true;
    console.warn(
      "[letria] Nenhum cabeçalho de IP encontrado: visitantes sem conta vão dividir o mesmo limite. Defina LETRIA_TRUSTED_IP_HEADER para o seu host.",
    );
  }
  return `ip:${(address || "unknown").slice(0, 128)}`;
}
