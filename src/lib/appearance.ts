export type ThemeMode = "lavanda" | "classico" | "noturno" | "papel";
export type InterfaceStyle = "minimalista" | "editorial" | "aconchegante" | "foco" | "personalizado";
export type AccentPreset = "ameixa" | "dourado" | "lavanda" | "esmeralda";
export type AreaId = "inicio" | "stories" | "write" | "estudio" | "biblioteca" | "atelie";

export type HomeWidgetId =
  | "banner"
  | "projects"
  | "shortcuts"
  | "liaQuick"
  | "progress"
  | "upgradeCard"
  | "momentWidgets";

export type MomentWidgetToggles = {
  lastChapter: boolean;
  ideaReminder: boolean;
  liaSuggestion: boolean;
  writingCalendar: boolean;
};

export type ProjectVisualIdentity = {
  coverUrl?: string;
  bannerUrl?: string;
  accentColor?: AccentPreset;
  tagline?: string;
  moodNotes?: string;
};

export type AppearanceSettings = {
  theme: ThemeMode;
  interfaceStyle: InterfaceStyle;
  accent: AccentPreset;
  nickname: string;
  welcomeMessage: string;
  customBannerUrl: string;
  bannerByProject: Record<string, string>;
  projectVisuals: Record<string, ProjectVisualIdentity>;
  selectedBannerProjectId: string;
  shortcuts: string[];
  homeOrder: HomeWidgetId[];
  hiddenWidgets: HomeWidgetId[];
  momentWidgets: MomentWidgetToggles;
  compactDensity: boolean;
};

export const ALL_SHORTCUT_IDS = [
  "editor",
  "revisao",
  "mapas",
  "cronologia",
  "personagens",
  "capas",
  "exportar",
  "biblioteca",
  "atelie",
  "lia",
] as const;

export type ShortcutId = (typeof ALL_SHORTCUT_IDS)[number];

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: "lavanda",
  interfaceStyle: "editorial",
  accent: "ameixa",
  nickname: "Clara",
  welcomeMessage: "Que tal continuar sua história hoje?",
  customBannerUrl: "",
  bannerByProject: {},
  projectVisuals: {},
  selectedBannerProjectId: "auto",
  shortcuts: ["editor", "revisao", "mapas", "cronologia", "personagens", "capas", "exportar"],
  homeOrder: ["banner", "projects", "shortcuts", "momentWidgets", "liaQuick", "progress", "upgradeCard"],
  hiddenWidgets: [],
  momentWidgets: {
    lastChapter: true,
    ideaReminder: true,
    liaSuggestion: true,
    writingCalendar: true,
  },
  compactDensity: false,
};

const STORAGE_KEY = "letria.appearance.etapa2.v1";

export function loadAppearance(): AppearanceSettings {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const legacyDark = window.localStorage.getItem("letria-theme") === "dark";
      return { ...DEFAULT_APPEARANCE, theme: legacyDark ? "noturno" : "lavanda" };
    }
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    return {
      ...DEFAULT_APPEARANCE,
      ...parsed,
      bannerByProject: { ...(parsed.bannerByProject ?? {}) },
      projectVisuals: { ...(parsed.projectVisuals ?? {}) },
      shortcuts: Array.isArray(parsed.shortcuts) && parsed.shortcuts.length > 0
        ? parsed.shortcuts
        : DEFAULT_APPEARANCE.shortcuts,
      homeOrder: Array.isArray(parsed.homeOrder) && parsed.homeOrder.length > 0
        ? parsed.homeOrder
        : DEFAULT_APPEARANCE.homeOrder,
      hiddenWidgets: Array.isArray(parsed.hiddenWidgets) ? parsed.hiddenWidgets : [],
      momentWidgets: {
        ...DEFAULT_APPEARANCE.momentWidgets,
        ...(parsed.momentWidgets ?? {}),
      },
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function saveAppearance(next: AppearanceSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    const isDark = next.theme === "noturno";
    window.localStorage.setItem("letria-theme", isDark ? "dark" : "light");
  } catch {
    // ignore storage quota errors
  }
}

export function applyAppearanceToDocument(settings: AppearanceSettings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark = settings.theme === "noturno";
  root.classList.toggle("dark", isDark);
  root.dataset.letriaTheme = settings.theme;
  root.dataset.letriaStyle = settings.interfaceStyle;
  root.dataset.letriaAccent = settings.accent;
  root.dataset.letriaDensity = settings.compactDensity ? "compact" : "comfortable";
}
