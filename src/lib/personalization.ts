// Preferências de aparência e de layout. Ficam só neste aparelho (localStorage).
// A imagem de destaque é reduzida no navegador antes de ser guardada.

export type LiaPosition = "right" | "top" | "hidden";
export type CardId = "projects" | "works" | "goal" | "shortcuts";

export type Prefs = {
  nickname: string;
  /** Matiz (0–360) da cor de destaque; null mantém a cor padrão do Letria (ameixa). */
  accentHue: number | null;
  liaPosition: LiaPosition;
  hiddenCards: CardId[];
};

export const DEFAULT_PREFS: Prefs = { nickname: "", accentHue: null, liaPosition: "right", hiddenCards: [] };

export const CARD_LABELS: Record<CardId, string> = {
  projects: "Projetos e conversas recentes",
  works: "Obras do Estúdio",
  goal: "Meta de hoje",
  shortcuts: "Atalhos",
};

export const ACCENT_PRESETS: { label: string; hue: number | null }[] = [
  { label: "Ameixa", hue: null },
  { label: "Azul", hue: 250 },
  { label: "Verde", hue: 160 },
  { label: "Rosa", hue: 350 },
  { label: "Âmbar", hue: 65 },
  { label: "Vermelho", hue: 25 },
];

const PREFS_KEY = "letria.prefs.v1";
const BANNER_KEY = "letria.banner.v1";
const STYLE_ID = "letria-accent";
const CARD_IDS = Object.keys(CARD_LABELS) as CardId[];

export function readPrefs(): Prefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "null");
    if (!value || typeof value !== "object") return DEFAULT_PREFS;
    const record = value as Record<string, unknown>;
    const hue = record.accentHue;
    const position = record.liaPosition;
    return {
      nickname: typeof record.nickname === "string" ? record.nickname.slice(0, 30) : "",
      accentHue: typeof hue === "number" && Number.isFinite(hue) && hue >= 0 && hue <= 360 ? hue : null,
      liaPosition: position === "top" || position === "hidden" || position === "right" ? position : "right",
      hiddenCards: Array.isArray(record.hiddenCards)
        ? record.hiddenCards.filter((id): id is CardId => CARD_IDS.includes(id as CardId))
        : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(prefs: Prefs) {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

// Troca só as cores de destaque, mantendo o resto da identidade do Letria.
export function applyAccent(hue: number | null) {
  if (typeof document === "undefined") return;
  let element = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (hue === null) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement("style");
    element.id = STYLE_ID;
    document.head.appendChild(element);
  }
  const glow = (hue + 9) % 360;
  const far = (hue + 14) % 360;
  element.textContent = `:root{--primary:oklch(0.465 0.125 ${hue});--primary-glow:oklch(0.68 0.095 ${glow});--ring:oklch(0.62 0.11 ${hue});--secondary:oklch(0.93 0.035 ${glow});--secondary-foreground:oklch(0.32 0.07 ${hue});--gradient-primary:linear-gradient(125deg, oklch(0.43 0.13 ${hue}), oklch(0.62 0.105 ${far}));}
.dark{--primary:oklch(0.73 0.105 ${hue});--primary-glow:oklch(0.79 0.075 75);--ring:oklch(0.72 0.09 ${hue});--secondary:oklch(0.29 0.04 ${hue});--secondary-foreground:oklch(0.92 0.015 80);--gradient-primary:linear-gradient(125deg, oklch(0.67 0.12 ${hue}), oklch(0.76 0.08 75));}`;
}

export function readBanner(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(BANNER_KEY);
  } catch {
    return null;
  }
}

export function clearBanner() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(BANNER_KEY);
  } catch {
    // ignora
  }
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("imagem"));
    image.src = url;
  });
}

/** Reduz e salva a imagem de destaque. Devolve uma mensagem de erro ou null se deu certo. */
export async function saveBannerFromFile(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return "Escolha um arquivo de imagem.";
  if (file.size > 20 * 1024 * 1024) return "A imagem é grande demais (máximo de 20 MB).";
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const attempts: [number, number][] = [
      [1600, 0.8],
      [1280, 0.7],
      [1024, 0.6],
    ];
    for (const [maxWidth, quality] of attempts) {
      const scale = Math.min(1, maxWidth / image.naturalWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) return "Não consegui processar a imagem neste navegador.";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= 900_000) {
        try {
          window.localStorage.setItem(BANNER_KEY, data);
          return null;
        } catch {
          return "A imagem não coube no armazenamento do navegador. Tente uma menor.";
        }
      }
    }
    return "Não consegui reduzir a imagem o bastante. Tente uma menor.";
  } catch {
    return "Não consegui abrir essa imagem. Alguns formatos, como HEIC, podem não funcionar.";
  } finally {
    URL.revokeObjectURL(url);
  }
}
