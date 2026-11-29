type Usage = { date: string; count: number };

const usageByVisitor = new Map<string, Usage>();

function configuredDailyLimit() {
  const value = Number(process.env.LETRIA_DAILY_LIMIT_PER_VISITOR ?? 500);
  return Number.isInteger(value) && value > 0 ? value : 500;
}

export function consumeDailyRequest(visitor: string, now = new Date()) {
  const date = now.toISOString().slice(0, 10);
  const limit = configuredDailyLimit();
  const current = usageByVisitor.get(visitor);
  if (current?.date === date && current.count >= limit) {
    return { allowed: false, limit, remaining: 0 };
  }

  const count = current?.date === date ? current.count + 1 : 1;
  usageByVisitor.set(visitor, { date, count });

  if (usageByVisitor.size > 20_000) {
    for (const [key, value] of usageByVisitor) {
      if (value.date !== date) usageByVisitor.delete(key);
    }
    while (usageByVisitor.size > 20_000) {
      const oldest = usageByVisitor.keys().next().value;
      if (!oldest) break;
      usageByVisitor.delete(oldest);
    }
  }

  return { allowed: true, limit, remaining: Math.max(0, limit - count) };
}

export function getVisitorKey(request: Request) {
  const address =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("cf-connecting-ip") ??
    "unknown";
  return address.slice(0, 128);
}
