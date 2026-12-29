import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BookOpen, ImagePlus, Library, PenLine, SlidersHorizontal, Sparkles, WandSparkles, Feather, BookMarked } from "lucide-react";
import { LiaAvatar } from "@/components/site-chrome";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  DAILY_WORD_GOAL_DEFAULT,
  hydrateLocalData,
  localDateKey,
  readProjects,
  readStudio,
  type WritingProject,
} from "@/lib/local-data";
import { countStudioWords, type StudioWork } from "@/lib/studio-data";
import {
  ACCENT_PRESETS,
  CARD_LABELS,
  DEFAULT_PREFS,
  applyAccent,
  clearBanner,
  readBanner,
  readPrefs,
  saveBannerFromFile,
  writePrefs,
  type CardId,
  type LiaPosition,
  type Prefs,
} from "@/lib/personalization";

export const Route = createFileRoute("/inicio")({
  head: () => ({
    meta: [
      { title: "Início — Letria" },
      {
        name: "description",
        content: "Seu espaço no Letria: continue escrevendo, veja seus projetos e converse com a Lia.",
      },
    ],
  }),
  component: Inicio,
});

const STARTERS = [
  { label: "Desenvolver uma ideia", text: "Quero desenvolver uma ideia: " },
  { label: "Revisar meu texto", text: "Revise este texto, mantendo o meu estilo: " },
  { label: "Analisar um capítulo", text: "Analise este capítulo e me diga o que melhorar: " },
  { label: "Criar uma cena", text: "Crie uma cena em que " },
];

const LIA_POSITIONS: { id: LiaPosition; label: string }[] = [
  { id: "right", label: "À direita" },
  { id: "top", label: "No topo" },
  { id: "hidden", label: "Escondida" },
];

function formatDate(iso: string) {
  const time = Date.parse(iso);
  return Number.isFinite(time) ? new Date(time).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : "";
}

function Inicio() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [projects, setProjects] = useState<WritingProject[]>([]);
  const [works, setWorks] = useState<StudioWork[]>([]);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [banner, setBanner] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [bannerError, setBannerError] = useState("");
  const [quick, setQuick] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setPrefs(readPrefs());
    setBanner(readBanner());
    void (async () => {
      await hydrateLocalData();
      if (cancelled) return;
      const list = readProjects().filter((project) => project.messages.length > 1);
      list.sort(
        (a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
      );
      setProjects(list);
      setWorks(
        readStudio()
          .works.filter(
            (work) =>
              work.chapters.some((chapter) => chapter.content.trim()) ||
              work.characters.length > 0 ||
              work.scenes.length > 0,
          )
          .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
      );
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function update(patch: Partial<Prefs>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    writePrefs(next);
    if ("accentHue" in patch) applyAccent(next.accentHue);
  }

  function toggleCard(id: CardId) {
    update({
      hiddenCards: prefs.hiddenCards.includes(id)
        ? prefs.hiddenCards.filter((card) => card !== id)
        : [...prefs.hiddenCards, id],
    });
  }

  async function chooseBanner(file: File) {
    setBannerError("");
    const error = await saveBannerFromFile(file);
    if (error) setBannerError(error);
    else setBanner(readBanner());
  }

  function openProject(id?: string) {
    try {
      if (id) window.sessionStorage.setItem("letria.open-project", id);
    } catch {
      // abre o projeto mais recente
    }
    void navigate({ to: "/assistente" });
  }

  function submitQuick(event: FormEvent) {
    event.preventDefault();
    const text = quick.trim();
    try {
      if (text) window.sessionStorage.setItem("letria.pending-prompt", text);
    } catch {
      // abre a conversa sem o texto
    }
    void navigate({ to: "/assistente" });
  }

  const today = localDateKey();
  const wordsToday = projects.reduce(
    (sum, project) => sum + (project.dailyWordProgress.date === today ? project.dailyWordProgress.words : 0),
    0,
  );
  const goal = projects[0]?.dailyWordGoal || DAILY_WORD_GOAL_DEFAULT;
  const percent = Math.min(100, Math.round((wordsToday / goal) * 100));
  const hidden = (id: CardId) => prefs.hiddenCards.includes(id);
  const nickname = prefs.nickname.trim();
  const last = projects[0];

  const liaBox =
    prefs.liaPosition === "hidden" ? null : (
      <section className="dashboard-lia-card rounded-3xl border border-border bg-card p-5 shadow-elegant">
        <div className="flex items-center gap-3">
          <LiaAvatar className="h-11 w-11" />
          <div>
            <h2 className="text-lg font-semibold leading-tight">Lia</h2>
            <p className="text-xs text-muted-foreground">Sua parceira de escrita</p>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Sobre o que você quer conversar hoje?</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {STARTERS.map((starter) => (
            <button
              key={starter.label}
              type="button"
              onClick={() => setQuick(starter.text)}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              {starter.label}
            </button>
          ))}
        </div>
        <form onSubmit={submitQuick} className="mt-3 flex gap-2">
          <input
            value={quick}
            onChange={(event) => setQuick(event.target.value)}
            maxLength={2000}
            placeholder="Pergunte para a Lia…"
            aria-label="Pergunte para a Lia"
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            type="submit"
            aria-label="Abrir a conversa com a Lia"
            className="shrink-0 rounded-xl bg-gradient-primary p-3 text-primary-foreground"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </section>
    );

  const goalCard = hidden("goal") ? null : (
    <section className="rounded-3xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Meta de hoje</h2>
      <div className="mt-3 flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0">
          <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90" aria-hidden="true">
            <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.5" stroke="currentColor" className="text-muted" />
            <circle
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              strokeWidth="3.5"
              strokeLinecap="round"
              stroke="currentColor"
              strokeDasharray={`${percent} 100`}
              className="text-primary"
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-sm font-bold">{percent}%</span>
        </div>
        <div className="min-w-0 text-sm">
          <p className="font-semibold">
            {wordsToday.toLocaleString("pt-BR")} / {goal.toLocaleString("pt-BR")} palavras
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Conta as palavras que tu escreveu hoje nas conversas. A meta vem do projeto mais recente.
          </p>
        </div>
      </div>
    </section>
  );

  const projectsCard = hidden("projects") ? null : (
    <section className="dashboard-section">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div><p className="editorial-eyebrow">Seu espaço criativo</p><h2 className="mt-1 text-2xl font-semibold">Seus projetos</h2></div>
        <Link to="/assistente" className="text-sm font-medium text-primary hover:underline">
          Abrir a Lia
        </Link>
      </div>
      {!ready ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center">
          <p className="text-sm text-muted-foreground">Ainda não há conversas salvas neste aparelho.</p>
          <button
            type="button"
            onClick={() => openProject()}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent"
          >
            <Sparkles className="h-4 w-4" /> Conversar com a Lia
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {projects.slice(0, 3).map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => openProject(project.id)}
              className="dashboard-project-card rounded-2xl border border-border bg-card p-4 text-left transition hover:border-primary/40"
            >
              <span className="block text-xs text-muted-foreground">{formatDate(project.updatedAt)}</span>
              <span className="mt-1 line-clamp-2 block font-semibold">{project.title}</span>
              <span className="mt-2 block text-xs text-muted-foreground">{project.messages.length} mensagens</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );

  const worksCard =
    hidden("works") || !ready || works.length === 0 ? null : (
      <section className="dashboard-section">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><p className="editorial-eyebrow">Manuscritos em andamento</p><h2 className="mt-1 text-2xl font-semibold">Obras do Estúdio</h2></div>
          <Link to="/estudio" className="text-sm font-medium text-primary hover:underline">
            Abrir o Estúdio
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {works.slice(0, 3).map((work) => (
            <Link
              key={work.id}
              to="/estudio"
              className="dashboard-project-card rounded-2xl border border-border bg-card p-4 transition hover:border-primary/40"
            >
              <span className="block text-xs text-muted-foreground">{formatDate(work.updatedAt)}</span>
              <span className="mt-1 line-clamp-2 block font-semibold">{work.title}</span>
              <span className="mt-2 block text-xs text-muted-foreground">
                {work.chapters.length} capítulos · {countStudioWords(work).toLocaleString("pt-BR")} palavras
              </span>
            </Link>
          ))}
        </div>
      </section>
    );

  const shortcutsCard = hidden("shortcuts") ? null : (
    <section className="dashboard-section">
      <div className="mb-4"><p className="editorial-eyebrow">Acesso rápido</p><h2 className="mt-1 text-2xl font-semibold">Suas ferramentas</h2></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Link to="/assistente" className="dashboard-tool-card flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-medium transition hover:border-primary/40"><Sparkles className="h-6 w-6 text-primary" strokeWidth={1.7}/>Lia</Link>
        <Link to="/estudio" className="dashboard-tool-card flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-medium transition hover:border-primary/40"><PenLine className="h-6 w-6 text-primary" strokeWidth={1.7}/>Estúdio</Link>
        <Link to="/estudio" search={{ section: "write" }} className="dashboard-tool-card flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-medium transition hover:border-primary/40"><Feather className="h-6 w-6 text-primary" strokeWidth={1.7}/>Write</Link>
        <Link to="/estudio" search={{ section: "atelier" }} className="dashboard-tool-card flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-medium transition hover:border-primary/40"><WandSparkles className="h-6 w-6 text-primary" strokeWidth={1.7}/>Ateliê</Link>
        <Link to="/ferramentas" className="dashboard-tool-card flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-medium transition hover:border-primary/40"><BookOpen className="h-6 w-6 text-primary" strokeWidth={1.7}/>Ferramentas</Link>
        <Link to="/biblioteca" className="dashboard-tool-card flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-medium transition hover:border-primary/40"><Library className="h-6 w-6 text-primary" strokeWidth={1.7}/>Biblioteca</Link>
      </div>
    </section>
  );

  const suggestionsCard = (
    <section className="dashboard-section">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div><p className="editorial-eyebrow">Um empurrão criativo</p><h2 className="mt-1 text-2xl font-semibold">Sugestões para você</h2></div>
        <Link to="/ferramentas" className="text-sm font-semibold text-primary hover:underline">Explorar ferramentas</Link>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {[
          { icon: WandSparkles, title: "Destrave uma cena", body: "Experimente três caminhos diferentes para o próximo capítulo.", prompt: "Me dê três possibilidades interessantes para desenvolver a próxima cena de uma história." },
          { icon: BookMarked, title: "Fortaleça seus personagens", body: "Encontre desejos, conflitos e contradições que dão profundidade.", prompt: "Ajude-me a aprofundar um personagem, explorando desejos, contradições, conflitos e evolução." },
          { icon: Feather, title: "Dê ritmo ao capítulo", body: "Descubra onde acelerar, respirar ou criar tensão.", prompt: "Analise como posso melhorar o ritmo narrativo de um capítulo, sem mudar os acontecimentos." },
        ].map(({ icon: Icon, title, body, prompt }) => (
          <button key={title} type="button" onClick={() => { try { window.sessionStorage.setItem("letria.pending-prompt", prompt); } catch {} void navigate({ to: "/assistente" }); }} className="dashboard-suggestion-card text-left">
            <span className="dashboard-suggestion-icon"><Icon className="h-5 w-5" /></span>
            <span className="mt-3 block font-semibold">{title}</span>
            <span className="mt-1 block text-sm leading-6 text-muted-foreground">{body}</span>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">Experimentar <ArrowRight className="h-4 w-4" /></span>
          </button>
        ))}
      </div>
    </section>
  );

  const liaRight = prefs.liaPosition === "right" && liaBox;

  return (
    <main className="dashboard-shell mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
      <section className="dashboard-hero relative overflow-hidden rounded-[1.8rem] border border-border shadow-elegant">
        {banner ? (
          <img src={banner} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-gradient-soft" />
        )}
        {banner && <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/35 to-black/10" />}
        <div className={`relative flex min-h-56 flex-col justify-end gap-4 p-6 sm:min-h-64 sm:p-9 ${banner ? "text-white" : ""}`}>
          <div>
            <h1 className="max-w-2xl text-3xl font-semibold leading-tight sm:text-[2.65rem]">
              Boas-vindas de volta{nickname ? `, ${nickname}` : ""}!
            </h1>
            <p className={`mt-1 ${banner ? "text-white/85" : "text-muted-foreground"}`}>
              {last ? "Que tal continuar a sua história hoje?" : "Vamos começar algo novo hoje?"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openProject(last?.id)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gradient-primary px-5 text-sm font-bold text-primary-foreground shadow-elegant"
            >
              {last ? "Continuar escrevendo" : "Conversar com a Lia"} <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
                banner ? "border-white/40 bg-black/25 text-white" : "border-border bg-card/80"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" /> Personalizar
            </button>
          </div>
        </div>
      </section>

      {prefs.liaPosition === "top" && liaBox && <div className="mt-6">{liaBox}</div>}

      <div className={`mt-6 grid gap-6 ${liaRight ? "lg:grid-cols-[minmax(0,1fr)_21rem]" : ""}`}>
        <div className="grid content-start gap-8">
          {projectsCard}
          {worksCard}
          {shortcutsCard}
          {suggestionsCard}
        </div>
        {(liaRight || goalCard) && (
          <div className="grid content-start gap-6">
            {liaRight}
            {goalCard}
          </div>
        )}
      </div>

      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Personalizar o Início</SheetTitle>
            <SheetDescription>As escolhas ficam salvas neste aparelho.</SheetDescription>
          </SheetHeader>
          <div className="mt-5 grid gap-6 pb-8">
            <section className="grid gap-2">
              <label htmlFor="letria-nickname" className="text-sm font-semibold">
                Como devemos te chamar?
              </label>
              <input
                id="letria-nickname"
                value={prefs.nickname}
                maxLength={30}
                onChange={(event) => update({ nickname: event.target.value })}
                placeholder="Nome ou apelido"
                className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </section>

            <section className="grid gap-2">
              <h3 className="text-sm font-semibold">Cor de destaque</h3>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => update({ accentHue: preset.hue })}
                    aria-label={`Cor ${preset.label}`}
                    aria-pressed={prefs.accentHue === preset.hue}
                    title={preset.label}
                    className={`h-9 w-9 rounded-full border-2 ${
                      prefs.accentHue === preset.hue ? "border-foreground" : "border-transparent"
                    }`}
                    style={{ backgroundColor: `oklch(0.55 0.13 ${preset.hue ?? 306})` }}
                  />
                ))}
              </div>
            </section>

            <section className="grid gap-2">
              <h3 className="text-sm font-semibold">Imagem de destaque</h3>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void chooseBanner(file);
                  event.currentTarget.value = "";
                }}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
                >
                  <ImagePlus className="h-4 w-4" /> Escolher imagem
                </button>
                {banner && (
                  <button
                    type="button"
                    onClick={() => {
                      clearBanner();
                      setBanner(null);
                    }}
                    className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
                  >
                    Remover
                  </button>
                )}
              </div>
              {bannerError && <p className="text-sm text-destructive">{bannerError}</p>}
              <p className="text-xs text-muted-foreground">
                A imagem é reduzida e fica só neste aparelho. Use uma imagem sua ou uma que tu tenha direito de usar.
              </p>
            </section>

            <section className="grid gap-2">
              <h3 className="text-sm font-semibold">Posição da Lia</h3>
              <div className="flex flex-wrap gap-2">
                {LIA_POSITIONS.map((position) => (
                  <button
                    key={position.id}
                    type="button"
                    onClick={() => update({ liaPosition: position.id })}
                    aria-pressed={prefs.liaPosition === position.id}
                    className={`rounded-lg border px-3 py-2 text-sm ${
                      prefs.liaPosition === position.id ? "border-primary bg-primary/10" : "border-border hover:bg-accent"
                    }`}
                  >
                    {position.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="grid gap-2">
              <h3 className="text-sm font-semibold">O que aparece no Início</h3>
              {(Object.keys(CARD_LABELS) as CardId[]).map((id) => (
                <label key={id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!hidden(id)} onChange={() => toggleCard(id)} />
                  {CARD_LABELS[id]}
                </label>
              ))}
            </section>
          </div>
        </SheetContent>
      </Sheet>
    </main>
  );
}
