import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  Compass,
  Feather,
  FilePenLine,
  FileText,
  FolderOpen,
  HardDrive,
  Home,
  Image as ImageIcon,
  Layers,
  Library,
  Lightbulb,
  Map as MapIcon,
  Palette,
  PenLine,
  Plus,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wand2,
  X,
} from "lucide-react";
import liaImg from "@/assets/lia.jpg";
import { LiaAvatar } from "@/components/site-chrome";
import {
  ALL_SHORTCUT_IDS,
  applyAppearanceToDocument,
  loadAppearance,
  saveAppearance,
  type AccentPreset,
  type AppearanceSettings,
  type HomeWidgetId,
  type InterfaceStyle,
  type ShortcutId,
  type ThemeMode,
} from "@/lib/appearance";
import {
  createProject,
  loadDailyWords,
  loadProjects,
  type WritingProject,
} from "@/lib/local-data";
import { getActivePlan } from "@/lib/plans";
import {
  createStudioWork,
  loadStudioLibrary,
  type StudioLibrary,
  type StudioWork,
} from "@/lib/studio-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Letria — Toda ideia merece ganhar vida" },
      {
        name: "description",
        content:
          "Página inicial editorial do Letria com banner dinâmico por projeto, atalhos configuráveis, temas, estilos de interface e assistência da Lia.",
      },
      { property: "og:title", content: "Letria — Toda ideia merece ganhar vida" },
      { property: "og:description", content: "Um espaço para imaginar, escrever e desenvolver suas ideias." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const PRESET_BANNERS: { id: string; label: string; subtitle: string; gradient: string; image?: string }[] = [
  {
    id: "crepusculo-literario",
    label: "Crepúsculo Literário",
    subtitle: "Janela lilás, chá quente e páginas abertas ao entardecer",
    gradient: "from-[#2d1942] via-[#4b2569] to-[#7c3f8a]",
  },
  {
    id: "reino-de-ether",
    label: "Fantasia & Reinos",
    subtitle: "Torres antigas, mapas e universos em construção",
    gradient: "from-[#1e2647] via-[#374375] to-[#685796]",
  },
  {
    id: "cafeteria-contemporanea",
    label: "Crônica & Cafeteria",
    subtitle: "Manhãs calmas, cadernos de notas e histórias do cotidiano",
    gradient: "from-[#3b251c] via-[#69422e] to-[#9c6947]",
  },
  {
    id: "bosque-encantado",
    label: "Floresta & Mistério",
    subtitle: "Trilhas silenciosas, segredos e atmosferas densas",
    gradient: "from-[#18312b] via-[#285247] to-[#4c7d6c]",
  },
];

const SHORTCUT_META: Record<
  ShortcutId,
  { label: string; to: "/estudio" | "/ferramentas" | "/biblioteca" | "/assistente"; tab?: string; icon: typeof PenLine }
> = {
  editor: { label: "Editor", to: "/estudio", tab: "editor", icon: PenLine },
  revisao: { label: "Revisão", to: "/ferramentas", icon: Wand2 },
  mapas: { label: "Mapas", to: "/estudio", tab: "world", icon: MapIcon },
  cronologia: { label: "Linha do Tempo", to: "/estudio", tab: "timeline", icon: Clock },
  personagens: { label: "Personagens", to: "/estudio", tab: "characters", icon: Users },
  capas: { label: "Capas", to: "/estudio", tab: "overview", icon: ImageIcon },
  exportar: { label: "Exportar", to: "/estudio", tab: "export", icon: FileText },
  biblioteca: { label: "Biblioteca", to: "/biblioteca", icon: Library },
  atelie: { label: "Ateliê", to: "/ferramentas", icon: Compass },
  lia: { label: "Falar com a Lia", to: "/assistente", icon: Sparkles },
};

const AREA_PILLARS: {
  id: string;
  name: string;
  badge: string;
  desc: string;
  to: "/estudio" | "/ferramentas" | "/biblioteca" | "/assistente";
  tags: string[];
}[] = [
  {
    id: "stories",
    name: "Letria Stories",
    badge: "Literário e imersivo",
    desc: "Construa mundos, personagens, mapas, cronologia e capítulos com continuidade narrativa.",
    to: "/estudio",
    tags: ["Fantasia", "Romance", "Mistério", "Personagens"],
  },
  {
    id: "write",
    name: "Letria Write",
    badge: "Profissional e funcional",
    desc: "Redações, artigos, relatórios, roteiros e textos claros com apoio rápido da Lia.",
    to: "/ferramentas",
    tags: ["Artigos", "Roteiros", "Resumos", "Revisão"],
  },
  {
    id: "biblioteca",
    name: "Biblioteca",
    badge: "Catalogada e explorável",
    desc: "Reúna referências, links, anotações e materiais ligados às suas obras.",
    to: "/biblioteca",
    tags: ["Referências", "Pesquisa", "Notas"],
  },
  {
    id: "atelie",
    name: "Ateliê e Lia",
    badge: "Livre e experimental",
    desc: "Teste ideias, cenas e conceitos sem alterar o manuscrito principal até você decidir.",
    to: "/assistente",
    tags: ["Brainstorm", "Cenas soltas", "Memória por obra"],
  },
];

function Index() {
  const navigate = useNavigate();
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => loadAppearance());
  const [projects, setProjects] = useState<WritingProject[]>(() => loadProjects());
  const [studioLib, setStudioLib] = useState<StudioLibrary>(() => loadStudioLibrary());
  const [dailyWords] = useState<number>(() => loadDailyWords());
  const [activePlan] = useState(() => getActivePlan());

  const [activeArea, setActiveArea] = useState<string>("inicio");
  const [liaQuickPrompt, setLiaQuickPrompt] = useState("");
  const [ideaNote, setIdeaNote] = useState(() => {
    if (typeof window === "undefined") return "Capítulo 4: explorar o motivo pelo qual o farol nunca apagou na tempestade.";
    return window.localStorage.getItem("letria.home-idea.v1") || "Capítulo 4: explorar o motivo pelo qual o farol nunca apagou na tempestade.";
  });

  // Modais / gavetas de personalização da Etapa 2
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showAppearanceModal, setShowAppearanceModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [newProjectGenre, setNewProjectGenre] = useState("Fantasia");
  const [customBannerInput, setCustomBannerInput] = useState("");
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    applyAppearanceToDocument(appearance);
    saveAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem("letria.home-idea.v1", ideaNote);
    } catch {
      // ignore
    }
  }, [ideaNote]);

  const notify = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  // Combina obras do Estúdio e projetos de escrita para uma visão unificada e realista
  const displayProjects = useMemo(() => {
    const works: StudioWork[] = studioLib.works ?? [];
    if (works.length > 0) {
      return works.map((w, idx) => {
        const chapterCount = w.chapters?.length || 1;
        const targetChapters = Math.max(chapterCount + 4, 12);
        const progressPct = Math.min(100, Math.round((chapterCount / targetChapters) * 100));
        const visual = appearance.projectVisuals[w.id];
        const bannerPreset = PRESET_BANNERS[idx % PRESET_BANNERS.length];
        return {
          id: w.id,
          title: w.title,
          subtitle: visual?.tagline || `${chapterCount} ${chapterCount === 1 ? "capítulo" : "capítulos"} · ${w.characters?.length || 0} personagens`,
          progressLabel: `Capítulos: ${chapterCount} de ${targetChapters}`,
          progressPct,
          lastChapterTitle: w.chapters?.[w.chapters.length - 1]?.title || "Capítulo inicial",
          bannerUrl: appearance.bannerByProject[w.id] || visual?.bannerUrl || visual?.coverUrl || "",
          presetGradient: bannerPreset.gradient,
          updatedAt: w.updatedAt,
          kind: "studio" as const,
        };
      });
    }
    return projects.map((p, idx) => {
      const msgCount = p.messages?.length || 0;
      const progressPct = Math.min(100, Math.max(15, msgCount * 8));
      const bannerPreset = PRESET_BANNERS[idx % PRESET_BANNERS.length];
      return {
        id: p.id,
        title: p.title,
        subtitle: visualTag(appearance, p.id) || `Modo ${p.mode} · ${msgCount} mensagens`,
        progressLabel: `${msgCount} interações registradas`,
        progressPct,
        lastChapterTitle: "Rascunho em andamento",
        bannerUrl: appearance.bannerByProject[p.id] || "",
        presetGradient: bannerPreset.gradient,
        updatedAt: p.updatedAt,
        kind: "writing" as const,
      };
    });
  }, [studioLib.works, projects, appearance.bannerByProject, appearance.projectVisuals]);

  const activeBannerProject = useMemo(() => {
    if (displayProjects.length === 0) return null;
    if (appearance.selectedBannerProjectId && appearance.selectedBannerProjectId !== "auto") {
      return displayProjects.find((p) => p.id === appearance.selectedBannerProjectId) ?? displayProjects[0];
    }
    return displayProjects[0];
  }, [displayProjects, appearance.selectedBannerProjectId]);

  const activeBannerImage = useMemo(() => {
    if (appearance.customBannerUrl.trim()) return appearance.customBannerUrl.trim();
    if (activeBannerProject?.bannerUrl) return activeBannerProject.bannerUrl;
    return "";
  }, [appearance.customBannerUrl, activeBannerProject]);

  const activeBannerGradient = useMemo(() => {
    if (!activeBannerProject) return PRESET_BANNERS[0].gradient;
    const idx = displayProjects.findIndex((p) => p.id === activeBannerProject.id);
    return PRESET_BANNERS[Math.max(0, idx) % PRESET_BANNERS.length].gradient;
  }, [activeBannerProject, displayProjects]);

  // Cálculo transparente baseado no plano ativo e na atividade local/estimada
  const estimatedCreditsUsed = useMemo(() => {
    const totalMsgs = projects.reduce((acc, p) => acc + (p.messages?.length || 0), 0);
    const base = Math.min(activePlan.dailyRequests, Math.max(8, totalMsgs * 4 + Math.round(dailyWords / 120)));
    return base;
  }, [projects, dailyWords, activePlan.dailyRequests]);

  const creditPercent = Math.min(100, Math.round((estimatedCreditsUsed / Math.max(1, activePlan.dailyRequests)) * 100));
  const storageUsedMb = useMemo(() => {
    const worksCount = studioLib.works?.length || 0;
    const projCount = projects.length;
    return Math.min(1024, 18 + worksCount * 14 + projCount * 6 + Math.round(dailyWords / 250));
  }, [studioLib.works, projects, dailyWords]);
  const storageCapMb = activePlan.id === "pro" ? 1024 : activePlan.id === "plus" ? 256 : 64;
  const storagePercent = Math.min(100, Math.max(6, Math.round((storageUsedMb / storageCapMb) * 100)));

  const handleUploadImage = (e: ChangeEvent<HTMLInputElement>, target: "banner" | "project") => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      notify("Escolha uma imagem de até 1,8 MB para manter o armazenamento leve.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      if (target === "banner") {
        setAppearance((prev) => ({ ...prev, customBannerUrl: dataUrl }));
        notify("Imagem do banner atualizada.");
      } else if (activeBannerProject) {
        setAppearance((prev) => ({
          ...prev,
          bannerByProject: { ...prev.bannerByProject, [activeBannerProject.id]: dataUrl },
          selectedBannerProjectId: activeBannerProject.id,
        }));
        notify(`Banner vinculado a "${activeBannerProject.title}".`);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleShortcut = (id: ShortcutId) => {
    setAppearance((prev) => {
      const exists = prev.shortcuts.includes(id);
      const nextShortcuts = exists
        ? prev.shortcuts.filter((item) => item !== id)
        : [...prev.shortcuts, id];
      return { ...prev, shortcuts: nextShortcuts.length > 0 ? nextShortcuts : [id] };
    });
  };

  const moveShortcut = (id: ShortcutId, dir: -1 | 1) => {
    setAppearance((prev) => {
      const idx = prev.shortcuts.indexOf(id);
      if (idx === -1) return prev;
      const targetIdx = idx + dir;
      if (targetIdx < 0 || targetIdx >= prev.shortcuts.length) return prev;
      const copy = [...prev.shortcuts];
      const [removed] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, removed);
      return { ...prev, shortcuts: copy };
    });
  };

  const toggleHomeWidget = (widgetId: HomeWidgetId) => {
    setAppearance((prev) => {
      const hidden = prev.hiddenWidgets.includes(widgetId)
        ? prev.hiddenWidgets.filter((w) => w !== widgetId)
        : [...prev.hiddenWidgets, widgetId];
      return { ...prev, hiddenWidgets: hidden };
    });
  };

  const handleCreateQuickProject = () => {
    const title = newProjectTitle.trim() || `Nova Obra (${newProjectGenre})`;
    const createdWork = createStudioWork(title);
    const updatedLib = loadStudioLibrary();
    setStudioLib(updatedLib);

    const createdWriting = createProject(`${title} — Notas e Lia`);
    setProjects(loadProjects());

    setAppearance((prev) => ({
      ...prev,
      selectedBannerProjectId: createdWork.id,
      projectVisuals: {
        ...prev.projectVisuals,
        [createdWork.id]: { tagline: `${newProjectGenre} · Criado no Letria` },
      },
    }));
    setNewProjectTitle("");
    setShowNewProjectModal(false);
    notify(`Projeto "${createdWork.title}" criado no Estúdio.`);
    void createdWriting;
  };

  const goToLiaWithPrompt = (promptText?: string) => {
    const q = (promptText ?? liaQuickPrompt).trim();
    if (q) {
      try {
        window.sessionStorage.setItem("letria.prefill-prompt.v1", q);
      } catch {
        // ignore
      }
    }
    void navigate({ to: "/assistente" });
  };

  const visibleShortcuts = appearance.shortcuts
    .map((id) => ({ id: id as ShortcutId, meta: SHORTCUT_META[id as ShortcutId] }))
    .filter((item) => Boolean(item.meta));

  const isWidgetVisible = (id: HomeWidgetId) => !appearance.hiddenWidgets.includes(id);

  return (
    <main className="min-h-screen bg-gradient-soft pb-20">
      {savedToast && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-full border border-primary/30 bg-card px-4 py-2.5 text-xs font-semibold text-foreground shadow-elegant">
          <Check className="h-4 w-4 text-primary" />
          <span>{savedToast}</span>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* Barra superior de áreas especializadas e personalização rápida */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/85 px-4 py-2.5 backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "inicio", label: "Início", icon: Home, to: null },
              { id: "stories", label: "Stories", icon: BookOpen, to: "/estudio" as const },
              { id: "write", label: "Write", icon: FilePenLine, to: "/ferramentas" as const },
              { id: "biblioteca", label: "Biblioteca", icon: Library, to: "/biblioteca" as const },
              { id: "atelie", label: "Ateliê", icon: Compass, to: "/assistente" as const },
            ].map((item) => {
              const Icon = item.icon;
              const isCurrent = activeArea === item.id;
              if (item.to) {
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    onClick={() => setActiveArea(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      isCurrent
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveArea("inicio")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    isCurrent
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/40"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
              <span>Personalizar atalhos</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAppearanceModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3.5 py-1.5 text-xs font-bold text-secondary-foreground transition hover:brightness-95"
            >
              <Palette className="h-3.5 w-3.5 text-primary" />
              <span>Aparência &amp; Banner</span>
            </button>
          </div>
        </div>

        {/* Grade principal: coluna editorial esquerda + painel lateral da Lia, progresso e planos */}
        <div className="grid gap-6 lg:grid-cols-[1.65fr_0.95fr] lg:items-start">
          {/* Coluna principal */}
          <div className="space-y-6">
            {/* 1. Banner dinâmico por projeto */}
            {isWidgetVisible("banner") && (
              <section
                aria-label="Banner de boas-vindas dinâmico"
                className={`relative overflow-hidden rounded-[1.65rem] border border-white/25 bg-gradient-to-br ${activeBannerGradient} p-6 text-white shadow-elegant sm:p-8`}
              >
                {activeBannerImage && (
                  <img
                    src={activeBannerImage}
                    alt={activeBannerProject ? `Cenário de ${activeBannerProject.title}` : "Banner do Letria"}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-luminosity"
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#1c102b]/85 via-[#2a1640]/65 to-transparent" />

                <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                  <div className="max-w-xl">
                    <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-sm">
                      <Feather className="h-3.5 w-3.5 text-amber-200" />
                      <span>
                        {activeBannerProject
                          ? `Projeto em foco: ${activeBannerProject.title}`
                          : "Espaço criativo do autor"}
                      </span>
                    </div>

                    <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
                      Bem-vindo(a) de volta,{" "}
                      <span className="italic text-amber-200">{appearance.nickname || "Autor"}!</span>
                    </h1>

                    <p className="mt-2 text-sm leading-relaxed text-white/90 sm:text-base">
                      {appearance.welcomeMessage}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <Link
                        to="/estudio"
                        className="inline-flex items-center gap-2 rounded-full bg-gradient-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-md transition hover:-translate-y-0.5 sm:text-sm"
                      >
                        <span>Continuar escrevendo</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setShowAppearanceModal(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>Trocar banner ou tema</span>
                      </button>
                    </div>
                  </div>

                  {/* Seletor rápido de projeto para o banner dinâmico */}
                  {displayProjects.length > 0 && (
                    <div className="w-full rounded-2xl border border-white/20 bg-black/30 p-3 backdrop-blur-md sm:w-56">
                      <label htmlFor="banner-project-select" className="block text-[11px] font-semibold uppercase tracking-wider text-white/75">
                        Banner do projeto
                      </label>
                      <select
                        id="banner-project-select"
                        value={appearance.selectedBannerProjectId}
                        onChange={(e) =>
                          setAppearance((prev) => ({
                            ...prev,
                            selectedBannerProjectId: e.target.value,
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#1c102b]/90 px-2.5 py-2 text-xs font-medium text-white focus:outline-none"
                      >
                        <option value="auto">Automático (projeto principal)</option>
                        {displayProjects.map((proj) => (
                          <option key={proj.id} value={proj.id}>
                            {proj.title}
                          </option>
                        ))}
                      </select>
                      <p className="mt-2 text-[11px] text-white/75">
                        Estilo: <strong className="capitalize">{appearance.interfaceStyle}</strong> · Tema:{" "}
                        <strong className="capitalize">{appearance.theme}</strong>
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 2. Seus Projetos */}
            {isWidgetVisible("projects") && (
              <section aria-label="Seus projetos" className="surface-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold text-foreground sm:text-2xl">Seus Projetos</h2>
                    <p className="text-xs text-muted-foreground">
                      Clique em uma obra para definir o banner dinâmico ou abra o Estúdio para escrever.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowNewProjectModal(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground transition hover:brightness-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Novo</span>
                    </button>
                    <Link to="/estudio" className="soft-link text-xs">
                      Ver todos <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {displayProjects.slice(0, 3).map((proj, index) => {
                    const isSelected = activeBannerProject?.id === proj.id;
                    const grad = PRESET_BANNERS[index % PRESET_BANNERS.length].gradient;
                    return (
                      <div
                        key={proj.id}
                        className={`group flex flex-col justify-between rounded-2xl border bg-card p-2.5 transition ${
                          isSelected ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/40"
                        }`}
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setAppearance((prev) => ({
                                ...prev,
                                selectedBannerProjectId: proj.id,
                              }));
                              notify(`Banner atualizado para "${proj.title}".`);
                            }}
                            className={`relative block h-28 w-full overflow-hidden rounded-xl bg-gradient-to-br ${grad} text-left`}
                            title="Usar este projeto no banner inicial"
                          >
                            {proj.bannerUrl && (
                              <img
                                src={proj.bannerUrl}
                                alt={proj.title}
                                className="h-full w-full object-cover opacity-80 transition duration-300 group-hover:scale-105"
                              />
                            )}
                            <span className="absolute bottom-2 left-2 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                              {proj.title}
                            </span>
                          </button>

                          <Link to="/estudio" className="mt-2.5 block">
                            <h3 className="line-clamp-1 font-serif text-sm font-semibold text-foreground group-hover:text-primary">
                              {proj.title}
                            </h3>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{proj.progressLabel}</p>
                          </Link>
                        </div>

                        <div className="mt-3">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-gradient-primary transition-all duration-300"
                              style={{ width: `${proj.progressPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Card + Novo Projeto */}
                  <button
                    type="button"
                    onClick={() => setShowNewProjectModal(true)}
                    className="flex min-h-[11.5rem] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/35 bg-muted/40 p-4 text-center transition hover:border-primary hover:bg-secondary/40"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/12 text-primary">
                      <Plus className="h-5 w-5" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">Novo Projeto</span>
                    <span className="text-[11px] text-muted-foreground">Criar obra no Estúdio</span>
                  </button>
                </div>
              </section>
            )}

            {/* 3. Suas Ferramentas (atalhos configuráveis) */}
            {isWidgetVisible("shortcuts") && (
              <section aria-label="Suas ferramentas" className="surface-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold text-foreground">Suas Ferramentas</h2>
                    <p className="text-xs text-muted-foreground">
                      Atalhos rápidos configuráveis para o seu fluxo diário.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowShortcutsModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:bg-muted"
                  >
                    <Settings className="h-3.5 w-3.5 text-primary" />
                    <span>Personalizar atalhos</span>
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
                  {visibleShortcuts.map(({ id, meta }) => {
                    const Icon = meta.icon;
                    return (
                      <Link
                        key={id}
                        to={meta.to}
                        className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-border/80 bg-background/80 px-2.5 py-3.5 text-center transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-secondary/40"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-secondary-foreground transition group-hover:bg-primary group-hover:text-primary-foreground">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-xs font-semibold text-foreground">{meta.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 4. O Letria se adapta ao momento (blocos configuráveis) */}
            {isWidgetVisible("momentWidgets") && (
              <section aria-label="Adaptado ao momento" className="surface-card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="editorial-eyebrow">
                      <Layers className="h-3.5 w-3.5" /> Adaptado ao seu momento
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-foreground">Seu espaço criativo hoje</h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {(
                      [
                        ["lastChapter", "Capítulo"],
                        ["ideaReminder", "Ideia"],
                        ["liaSuggestion", "Dica da Lia"],
                        ["writingCalendar", "Ritmo"],
                      ] as const
                    ).map(([key, label]) => {
                      const active = appearance.momentWidgets[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setAppearance((prev) => ({
                              ...prev,
                              momentWidgets: { ...prev.momentWidgets, [key]: !prev.momentWidgets[key] },
                            }))
                          }
                          className={`rounded-full px-2.5 py-1 font-semibold transition ${
                            active
                              ? "bg-secondary text-secondary-foreground"
                              : "bg-muted text-muted-foreground opacity-60"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {appearance.momentWidgets.lastChapter && (
                    <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                      <div className="flex items-center gap-2 text-xs font-bold text-primary">
                        <BookMarked className="h-4 w-4" />
                        <span>Último trecho em foco</span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-foreground">
                        {activeBannerProject?.lastChapterTitle || "Capítulo 1 — O começo da travessia"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Obra: {activeBannerProject?.title || "Seu projeto atual"}
                      </p>
                    </div>
                  )}

                  {appearance.momentWidgets.ideaReminder && (
                    <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                      <div className="flex items-center gap-2 text-xs font-bold text-primary">
                        <Lightbulb className="h-4 w-4" />
                        <span>Lembrete de ideia salvo</span>
                      </div>
                      <textarea
                        rows={2}
                        value={ideaNote}
                        onChange={(e) => setIdeaNote(e.target.value)}
                        aria-label="Lembrete de ideia rápida"
                        className="mt-1.5 w-full resize-none rounded-xl border border-border/70 bg-card px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                  )}

                  {appearance.momentWidgets.liaSuggestion && (
                    <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                      <div className="flex items-center gap-2 text-xs font-bold text-primary">
                        <Sparkles className="h-4 w-4" />
                        <span>Sugestão da Lia</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        Que tal revisar a motivação do personagem principal em{" "}
                        <span className="font-semibold text-foreground">
                          {activeBannerProject?.title || "sua história"}
                        </span>{" "}
                        antes de escrever a próxima cena?
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          goToLiaWithPrompt(
                            `Ajude-me a revisar a motivação do personagem e o próximo passo em "${activeBannerProject?.title || "meu projeto"}".`
                          )
                        }
                        className="soft-link mt-2 text-xs"
                      >
                        Abrir com a Lia <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {appearance.momentWidgets.writingCalendar && (
                    <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                      <div className="flex items-center gap-2 text-xs font-bold text-primary">
                        <CalendarDays className="h-4 w-4" />
                        <span>Ritmo de escrita hoje</span>
                      </div>
                      <p className="mt-1.5 text-lg font-semibold text-foreground">
                        {dailyWords.toLocaleString("pt-BR")} palavras
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Registradas hoje no seu espaço local · Plano {activePlan.label}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 5. Sugestões para você (base da imagem) */}
            <section aria-label="Sugestões para você" className="surface-card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-semibold text-foreground">Sugestões para você</h2>
                <Link to="/ferramentas" className="soft-link text-xs">
                  Ver mais <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  {
                    title: "10 ideias de cenas",
                    desc: "para o seu próximo capítulo",
                    cta: "Explorar ideias",
                    prompt: "Sugira 10 ideias de cenas criativas para o próximo capítulo da minha história.",
                  },
                  {
                    title: "Estrutura de arco narrativo",
                    desc: "para a sua história",
                    cta: "Ver guia",
                    prompt: "Monte um guia prático de estrutura de arco narrativo para organizar minha história.",
                  },
                  {
                    title: "Dicas de revisão literária",
                    desc: "para um texto ainda melhor",
                    cta: "Ver dicas",
                    prompt: "Quais são os melhores passos de revisão literária para melhorar ritmo, clareza e diálogos?",
                  },
                ].map((card) => (
                  <div
                    key={card.title}
                    className="flex flex-col justify-between rounded-2xl border border-border/80 bg-background/75 p-4"
                  >
                    <div>
                      <h3 className="font-serif text-sm font-semibold text-foreground">{card.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{card.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToLiaWithPrompt(card.prompt)}
                      className="soft-link mt-4 text-xs"
                    >
                      {card.cta} <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Coluna lateral direita: Lia (Beta), Seu progresso e Faça mais com o Letria! */}
          <aside className="space-y-6">
            {/* Widget da Lia */}
            {isWidgetVisible("liaQuick") && (
              <section className="surface-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <LiaAvatar className="h-10 w-10" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-semibold text-foreground">Lia</h2>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-secondary-foreground">
                          Beta
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">Sua parceira em todas as etapas da escrita.</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl bg-secondary/55 px-3.5 py-2.5 text-xs font-medium text-secondary-foreground">
                  Sobre o que você quer conversar hoje?
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[
                    ["Desenvolver uma ideia", "Ajude-me a desenvolver uma nova ideia de história ou cena."],
                    ["Revisar meu texto", "Revise clareza, fluidez e estilo do trecho que eu enviar."],
                    ["Analisar um capítulo", "Analise ritmo, tensão e continuidade do meu capítulo."],
                    ["Criar uma cena", "Escreva uma cena envolvente a partir destas premissas:"],
                  ].map(([label, samplePrompt]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => goToLiaWithPrompt(samplePrompt)}
                      className="rounded-xl border border-border/80 bg-background px-3 py-2 text-left text-xs font-semibold text-foreground transition hover:border-primary/40 hover:bg-secondary/35"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    goToLiaWithPrompt();
                  }}
                  className="mt-3.5 flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 focus-within:border-primary"
                >
                  <input
                    type="text"
                    value={liaQuickPrompt}
                    onChange={(e) => setLiaQuickPrompt(e.target.value)}
                    placeholder="Pergunte para a Lia..."
                    className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar para a Lia"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:brightness-110"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </section>
            )}

            {/* Seu progresso / Créditos Lia & Armazenamento */}
            {isWidgetVisible("progress") && (
              <section className="surface-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-foreground">Seu progresso</h2>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                    Plano {activePlan.label}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-4">
                  <div
                    className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(var(--primary) ${creditPercent * 3.6}deg, var(--muted) 0deg)`,
                    }}
                  >
                    <div className="flex h-15 w-15 items-center justify-center rounded-full bg-card text-sm font-bold text-foreground">
                      {creditPercent}%
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-foreground">Uso estimado de IA</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {estimatedCreditsUsed} / {activePlan.dailyRequests} solicitações de referência
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Estimativa local baseada na atividade registrada.
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-border/70 bg-background/70 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <HardDrive className="h-3.5 w-3.5 text-primary" /> Armazenamento local
                    </span>
                    <span className="font-semibold text-muted-foreground">
                      {storageUsedMb} MB / {storageCapMb} MB
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-primary transition-all"
                      style={{ width: `${storagePercent}%` }}
                    />
                  </div>
                </div>
              </section>
            )}

            {/* Card Faça mais com o Letria! */}
            {isWidgetVisible("upgradeCard") && (
              <section className="relative overflow-hidden rounded-[1.5rem] border border-primary/25 bg-gradient-to-br from-[#2a1640] via-[#452163] to-[#683278] p-5 text-white shadow-elegant">
                <img
                  src={liaImg}
                  alt=""
                  className="pointer-events-none absolute -right-4 -bottom-6 h-32 w-28 rounded-2xl object-cover object-top opacity-30"
                />
                <div className="relative z-10">
                  <h2 className="text-xl font-semibold text-white">Faça mais com o Letria!</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/85">
                    Conheça os planos do Letria e veja limites de projetos, memória narrativa e recursos.
                  </p>
                  <Link
                    to="/planos"
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow transition hover:-translate-y-0.5"
                  >
                    <span>Conhecer planos</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </section>
            )}
          </aside>
        </div>

        {/* Pilares e áreas especializadas (Stories, Write, Biblioteca, Ateliê) */}
        <section className="mt-10">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="editorial-eyebrow">Áreas especializadas</p>
              <h2 className="mt-1 text-2xl font-semibold text-foreground">
                Cada espaço com a sua própria personalidade
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Mesma identidade editorial, fluxos adaptados ao que você cria.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {AREA_PILLARS.map((area) => (
              <Link
                key={area.id}
                to={area.to}
                className="surface-card group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-primary/40"
              >
                <div>
                  <span className="inline-block rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-secondary-foreground">
                    {area.badge}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-foreground group-hover:text-primary">
                    {area.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{area.desc}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {area.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
                      {tag}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Rodapé */}
        <footer className="mt-12 border-t border-border/70 pt-6 text-sm text-muted-foreground">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2.5">
              <img src="/letria-logo.png" alt="" width={34} height={34} className="h-8 w-8 object-contain" />
              <span className="font-serif text-base font-semibold text-foreground">Letria.</span>
              <span>· Toda ideia merece ganhar vida.</span>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link to="/planos" className="hover:text-foreground">Planos</Link>
              <Link to="/biblioteca" className="hover:text-foreground">Biblioteca</Link>
              <Link to="/ferramentas" className="hover:text-foreground">Ferramentas</Link>
              <Link to="/assistente" className="hover:text-foreground">Falar com a Lia</Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Modal: Personalizar atalhos */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-elegant">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-foreground">Personalizar atalhos</h3>
              <button type="button" onClick={() => setShowShortcutsModal(false)} className="icon-button" aria-label="Fechar">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Escolha quais ferramentas aparecem na sua página inicial e ajuste a ordem dos ativos.
            </p>

            <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
              {ALL_SHORTCUT_IDS.map((id) => {
                const meta = SHORTCUT_META[id];
                const active = appearance.shortcuts.includes(id);
                const idx = appearance.shortcuts.indexOf(id);
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between rounded-2xl border border-border/80 bg-background/70 px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleShortcut(id)}
                      className="flex items-center gap-2.5 text-left text-xs font-semibold text-foreground"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                      </span>
                      <span>{meta.label}</span>
                    </button>

                    {active && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx <= 0}
                          onClick={() => moveShortcut(id, -1)}
                          className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold disabled:opacity-35"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx >= appearance.shortcuts.length - 1}
                          onClick={() => moveShortcut(id, 1)}
                          className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold disabled:opacity-35"
                        >
                          ↓
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAppearance((prev) => ({ ...prev, shortcuts: [...ALL_SHORTCUT_IDS.slice(0, 7)] }))}
                className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Restaurar padrão
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowShortcutsModal(false);
                  notify("Atalhos salvos na sua página inicial.");
                }}
                className="rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Aparência, Banner Dinâmico e Blocos da Home */}
      {showAppearanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-elegant">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-semibold text-foreground">Aparência e personalização</h3>
                <p className="text-xs text-muted-foreground">
                  Temas, estilos de interface, banner dinâmico por projeto e blocos da página inicial.
                </p>
              </div>
              <button type="button" onClick={() => setShowAppearanceModal(false)} className="icon-button" aria-label="Fechar">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Nome e mensagem de boas-vindas */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">Como quer ser chamado(a)</label>
                  <input
                    type="text"
                    value={appearance.nickname}
                    onChange={(e) => setAppearance((prev) => ({ ...prev, nickname: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">Mensagem de boas-vindas</label>
                  <input
                    type="text"
                    value={appearance.welcomeMessage}
                    onChange={(e) => setAppearance((prev) => ({ ...prev, welcomeMessage: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>
              </div>

              {/* Temas */}
              <div>
                <p className="text-xs font-semibold text-foreground">Tema de cores</p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ["lavanda", "Lavanda"],
                      ["classico", "Clássico"],
                      ["papel", "Papel"],
                      ["noturno", "Noturno"],
                    ] as [ThemeMode, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAppearance((prev) => ({ ...prev, theme: id }))}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        appearance.theme === id
                          ? "border-primary bg-secondary text-secondary-foreground"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cor de destaque */}
              <div>
                <p className="text-xs font-semibold text-foreground">Cor de destaque</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      ["ameixa", "Ameixa"],
                      ["lavanda", "Lavanda"],
                      ["dourado", "Dourado"],
                      ["esmeralda", "Esmeralda"],
                    ] as [AccentPreset, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAppearance((prev) => ({ ...prev, accent: id }))}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        appearance.accent === id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Estilo de interface */}
              <div>
                <p className="text-xs font-semibold text-foreground">Estilo de interface</p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(
                    [
                      ["minimalista", "Minimalista"],
                      ["editorial", "Editorial"],
                      ["aconchegante", "Aconchegante"],
                      ["foco", "Foco"],
                      ["personalizado", "Personalizado"],
                    ] as [InterfaceStyle, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAppearance((prev) => ({ ...prev, interfaceStyle: id }))}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        appearance.interfaceStyle === id
                          ? "border-primary bg-secondary text-secondary-foreground"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Banner por imagem ou URL */}
              <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                <p className="text-xs font-semibold text-foreground">Imagem do banner (envio próprio ou URL)</p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="url"
                    value={customBannerInput}
                    onChange={(e) => setCustomBannerInput(e.target.value)}
                    placeholder="https://... cole uma URL de imagem"
                    className="flex-1 rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAppearance((prev) => ({ ...prev, customBannerUrl: customBannerInput.trim() }));
                      notify("URL do banner aplicada.");
                    }}
                    className="rounded-xl bg-secondary px-3.5 py-2 text-xs font-bold text-secondary-foreground"
                  >
                    Aplicar URL
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary/40">
                    <ImageIcon className="h-3.5 w-3.5 text-primary" />
                    <span>Enviar imagem do dispositivo</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadImage(e, "banner")} />
                  </label>
                  {appearance.customBannerUrl && (
                    <button
                      type="button"
                      onClick={() => setAppearance((prev) => ({ ...prev, customBannerUrl: "" }))}
                      className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Remover imagem customizada
                    </button>
                  )}
                </div>
              </div>

              {/* Visibilidade dos blocos da home */}
              <div>
                <p className="text-xs font-semibold text-foreground">Blocos visíveis na página inicial</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      ["banner", "Banner"],
                      ["projects", "Seus Projetos"],
                      ["shortcuts", "Suas Ferramentas"],
                      ["momentWidgets", "Adaptado ao momento"],
                      ["liaQuick", "Lia rápida"],
                      ["progress", "Progresso"],
                      ["upgradeCard", "Card de planos"],
                    ] as [HomeWidgetId, string][]
                  ).map(([id, label]) => {
                    const visible = !appearance.hiddenWidgets.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleHomeWidget(id)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                          visible
                            ? "border-primary/40 bg-secondary/70 text-secondary-foreground"
                            : "border-border bg-muted/50 text-muted-foreground"
                        }`}
                      >
                        {visible ? "✓ " : "+ "}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAppearance(DEFAULT_APPEARANCE_SAFE());
                  notify("Personalização restaurada.");
                }}
                className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Restaurar padrão
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAppearanceModal(false);
                  notify("Aparência salva.");
                }}
                className="rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
              >
                Salvar e fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Novo Projeto */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-elegant">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-foreground">Novo projeto</h3>
              <button type="button" onClick={() => setShowNewProjectModal(false)} className="icon-button" aria-label="Fechar">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Crie uma nova obra no Estúdio e já defina o foco do seu banner inicial.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-foreground">Título da obra ou projeto</label>
                <input
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="Ex.: Crônicas de Névoa"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground">Gênero ou ambiente</label>
                <select
                  value={newProjectGenre}
                  onChange={(e) => setNewProjectGenre(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="Fantasia">Fantasia</option>
                  <option value="Romance">Romance</option>
                  <option value="Ficção científica">Ficção científica</option>
                  <option value="Mistério">Mistério</option>
                  <option value="Artigo / Ensaio">Artigo / Ensaio</option>
                  <option value="Roteiro">Roteiro</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreateQuickProject}
                className="rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
              >
                Criar projeto
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function visualTag(appearance: AppearanceSettings, id: string): string | undefined {
  return appearance.projectVisuals[id]?.tagline;
}

function DEFAULT_APPEARANCE_SAFE(): AppearanceSettings {
  return loadAppearance();
}
