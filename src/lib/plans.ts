/**
 * Camada de planos e limites de referência do Letria.
 * Limites "hard" de API continuam em variáveis de ambiente no servidor;
 * os valores abaixo refletem a proposta do produto sem prometer cobrança não testada.
 */

export type PlanId = "livre" | "essencial" | "criador" | "studio";
export type LegacyOrPlanId = PlanId | "free" | "plus" | "pro";

export type PlanDefinition = {
  id: PlanId;
  label: string;
  badge?: string;
  monthlyPriceBrl: number;
  annualEquivalentBrl: number;
  dailyRequests: number;
  monthlyCredits: number;
  maxWorks: number | null;
  storageGb: number;
  epubExport: boolean;
  docxPdfExport: boolean;
  dualAi: boolean;
  knowledgeMap: boolean;
  cloudHistory: boolean;
  collaboration: boolean;
  plannedOnly?: boolean;
};

export const PLANS: Record<PlanId, PlanDefinition> = {
  livre: {
    id: "livre",
    label: "Letria Livre",
    monthlyPriceBrl: 0,
    annualEquivalentBrl: 0,
    dailyRequests: 60,
    monthlyCredits: 50,
    maxWorks: 2,
    storageGb: 1,
    epubExport: false,
    docxPdfExport: false,
    dualAi: false,
    knowledgeMap: false,
    cloudHistory: false,
    collaboration: false,
  },
  essencial: {
    id: "essencial",
    label: "Letria Essencial",
    badge: "Entrada",
    monthlyPriceBrl: 19.9,
    annualEquivalentBrl: 16.9,
    dailyRequests: 180,
    monthlyCredits: 300,
    maxWorks: 5,
    storageGb: 10,
    epubExport: false,
    docxPdfExport: true,
    dualAi: false,
    knowledgeMap: false,
    cloudHistory: true,
    collaboration: false,
  },
  criador: {
    id: "criador",
    label: "Letria Criador",
    badge: "Recomendado",
    monthlyPriceBrl: 39.9,
    annualEquivalentBrl: 33.9,
    dailyRequests: 500,
    monthlyCredits: 1000,
    maxWorks: 20,
    storageGb: 30,
    epubExport: true,
    docxPdfExport: true,
    dualAi: true,
    knowledgeMap: true,
    cloudHistory: true,
    collaboration: false,
  },
  studio: {
    id: "studio",
    label: "Letria Studio",
    badge: "Avançado",
    monthlyPriceBrl: 79.9,
    annualEquivalentBrl: 66.9,
    dailyRequests: 1500,
    monthlyCredits: 3000,
    maxWorks: null,
    storageGb: 100,
    epubExport: true,
    docxPdfExport: true,
    dualAi: true,
    knowledgeMap: true,
    cloudHistory: true,
    collaboration: true,
    plannedOnly: true,
  },
};

const PLAN_KEY = "letria.plan.v1";

export function normalizePlanId(raw: string | null | undefined): PlanId {
  switch (raw) {
    case "livre":
    case "free":
      return "livre";
    case "essencial":
      return "essencial";
    case "criador":
    case "plus":
      return "criador";
    case "studio":
    case "pro":
      return "studio";
    default:
      return "livre";
  }
}

export function getLocalPlanId(): PlanId {
  try {
    if (typeof window === "undefined") return "livre";
    return normalizePlanId(window.localStorage.getItem(PLAN_KEY));
  } catch {
    /* ignore */
  }
  return "livre";
}

/** Em produção o plano virá da conta/assinatura; localmente permite pré-visualizar. */
export function setLocalPlanId(plan: LegacyOrPlanId) {
  try {
    window.localStorage.setItem(PLAN_KEY, normalizePlanId(plan));
  } catch {
    /* ignore */
  }
}

export function getActivePlan(): PlanDefinition {
  return PLANS[getLocalPlanId()];
}

export function estimateCreditCost(params: {
  kind: "chat" | "tool";
  inputChars: number;
  heavyAnalysis?: boolean;
}): { estimatedCredits: number; tier: "Baixo" | "Médio" | "Alto" } {
  const base = params.kind === "tool" ? 2 : 1;
  const charFactor = Math.floor(Math.max(0, params.inputChars) / 15_000);
  const analysisBonus = params.heavyAnalysis ? 4 : 0;
  const raw = Math.max(1, base + charFactor + analysisBonus);
  if (raw <= 2) return { estimatedCredits: raw, tier: "Baixo" };
  if (raw <= 6) return { estimatedCredits: raw, tier: "Médio" };
  return { estimatedCredits: raw, tier: "Alto" };
}
