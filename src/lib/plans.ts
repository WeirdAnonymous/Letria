/**
 * Planos do produto (base configurável).
 * Os limites “hard” de API continuam em env vars no servidor;
 * aqui é a camada de produto para UI e futuras checagens.
 */

export type PlanId = "free" | "plus" | "pro";

export type PlanDefinition = {
  id: PlanId;
  label: string;
  dailyRequests: number;
  maxWorks: number;
  epubExport: boolean;
  dualAi: boolean;
  knowledgeMap: boolean;
  cloudHistory: boolean;
};

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    label: "Gratuito",
    dailyRequests: 40,
    maxWorks: 3,
    epubExport: true,
    dualAi: false,
    knowledgeMap: true,
    cloudHistory: true,
  },
  plus: {
    id: "plus",
    label: "Plus",
    dailyRequests: 200,
    maxWorks: 30,
    epubExport: true,
    dualAi: true,
    knowledgeMap: true,
    cloudHistory: true,
  },
  pro: {
    id: "pro",
    label: "Pro",
    dailyRequests: 1000,
    maxWorks: 200,
    epubExport: true,
    dualAi: true,
    knowledgeMap: true,
    cloudHistory: true,
  },
};

const PLAN_KEY = "letria.plan.v1";

export function getLocalPlanId(): PlanId {
  try {
    if (typeof window === "undefined") return "free";
    const value = window.localStorage.getItem(PLAN_KEY);
    if (value === "plus" || value === "pro" || value === "free") return value;
  } catch {
    /* ignore */
  }
  return "free";
}

/** Em produção o plano virá da conta/assinatura; localmente permite pré-visualizar. */
export function setLocalPlanId(plan: PlanId) {
  try {
    window.localStorage.setItem(PLAN_KEY, plan);
  } catch {
    /* ignore */
  }
}

export function getActivePlan(): PlanDefinition {
  return PLANS[getLocalPlanId()];
}
