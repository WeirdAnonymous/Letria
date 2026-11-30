// Códigos de erro compartilhados entre servidor e navegador.
import { MIN_AGE } from "./lia-safety";

export const LETRIA_ERROR_CODES = [
  "AI_NOT_CONFIGURED",
  "TEXT_TOO_LARGE",
  "CONTEXT_TOO_LARGE",
  "MODEL_LIMIT",
  "MODEL_UNAVAILABLE",
  "MODEL_INCOMPATIBLE",
  "CONNECTION_FAILED",
  "TIMEOUT",
  "STREAM_INTERRUPTED",
  "AI_PROVIDER_ERROR",
  "DAILY_LIMIT",
  "TOO_MANY_CONCURRENT",
  "INVALID_REQUEST",
  "ORIGIN_NOT_ALLOWED",
  "LOGIN_REQUIRED",
  "AGE_NOT_CONFIRMED",
  "SAFETY_BLOCKED",
  "SAVE_FAILED",
  "CANCELLED",
] as const;

export type LetriaErrorCode = (typeof LETRIA_ERROR_CODES)[number];

export const ERROR_MESSAGES: Record<LetriaErrorCode, string> = {
  AI_NOT_CONFIGURED:
    "A configuração da IA precisa ser verificada. Avise a pessoa responsável pelo Letria.",
  TEXT_TOO_LARGE: "O texto ficou grande demais. Reduza o conteúdo e tente novamente.",
  CONTEXT_TOO_LARGE:
    'A conversa e a memória ficaram grandes demais para este modelo. Use "Atualizar com a conversa" na memória ou comece uma nova conversa no mesmo projeto.',
  MODEL_LIMIT: "O provedor de IA atingiu o limite de uso. Tente novamente em alguns minutos.",
  MODEL_UNAVAILABLE: "O modelo está temporariamente fora do ar. Tente novamente em alguns minutos.",
  MODEL_INCOMPATIBLE:
    "O modelo configurado não aceitou este tipo de pedido. Avise a pessoa responsável pelo Letria.",
  CONNECTION_FAILED: "Não consegui me conectar. Confira sua internet e tente de novo.",
  TIMEOUT:
    "A resposta demorou demais e foi encerrada. Tente de novo, talvez com um pedido mais curto.",
  STREAM_INTERRUPTED:
    "A resposta foi interrompida no meio. O que já chegou foi mantido; você pode gerar de novo.",
  AI_PROVIDER_ERROR: "O provedor de IA não aceitou este pedido. Revise o texto ou tente novamente.",
  DAILY_LIMIT: "Você atingiu o limite diário de pedidos. Tente novamente amanhã.",
  TOO_MANY_CONCURRENT:
    "Já tem uma resposta sendo gerada. Espere ela terminar ou pare antes de pedir outra.",
  INVALID_REQUEST: "O pedido está inválido. Revise o texto e tente novamente.",
  ORIGIN_NOT_ALLOWED: "Este pedido veio de um endereço não autorizado.",
  LOGIN_REQUIRED: "Entre na sua conta (ícone de pessoa no topo) para conversar com a Lia.",
  AGE_NOT_CONFIRMED: `Confirme que você tem ${MIN_AGE} anos ou mais para usar a Lia. Recarregue a página para ver a confirmação.`,
  SAFETY_BLOCKED:
    "Não posso escrever conteúdo sexual envolvendo menores de idade ou personagens com aparência infantil. Posso seguir a história de outro jeito, com personagens adultos.",
  SAVE_FAILED:
    "Não consegui salvar neste aparelho. Exporte um backup e libere espaço no navegador.",
  CANCELLED: "Pedido cancelado.",
};

export const ERROR_STATUS: Partial<Record<LetriaErrorCode, number>> = {
  TEXT_TOO_LARGE: 413,
  CONTEXT_TOO_LARGE: 413,
  MODEL_LIMIT: 503,
  AI_NOT_CONFIGURED: 503,
  MODEL_UNAVAILABLE: 503,
  MODEL_INCOMPATIBLE: 502,
  CONNECTION_FAILED: 502,
  TIMEOUT: 504,
  DAILY_LIMIT: 429,
  TOO_MANY_CONCURRENT: 429,
  INVALID_REQUEST: 400,
  ORIGIN_NOT_ALLOWED: 403,
  LOGIN_REQUIRED: 401,
  AGE_NOT_CONFIRMED: 403,
  SAFETY_BLOCKED: 422,
};

export function isLetriaErrorCode(value: unknown): value is LetriaErrorCode {
  return typeof value === "string" && (LETRIA_ERROR_CODES as readonly string[]).includes(value);
}

/** Marcador enviado no fim do stream quando a resposta é cortada pelo servidor. */
export const STREAM_ERROR_MARKER = "\u0000LETRIA_ERROR:";
