import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  BookOpen,
  Clapperboard,
  Clock3,
  Download,
  FileText,
  Globe2,
  MessageSquare,
  Network,
  PanelLeftOpen,
  X,
  Eye,
  EyeOff,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { downloadDocx, studioToDocxSections } from "@/lib/export-docx";
import { downloadEpub } from "@/lib/export-epub";
import { downloadTextFile, safeFilename, studioToMarkdown } from "@/lib/export-text";
import { buildKnowledgeMap } from "@/lib/knowledge-map";
import { getActivePlan } from "@/lib/plans";
import {
  createId,
  createProject,
  hydrateLocalData,
  readProjects,
  readStudio,
  writeProjects,
  writeStudio,
} from "@/lib/local-data";
import {
  buildStoryResearchContext,
  countStudioWords,
  createEmptyWork,
  getActiveWork,
  searchStudioWork,
  studioToMemoryPatch,
  upsertActiveWork,
  type StudioCharacter,
  type StudioLibrary,
  type StudioSearchHit,
  type StudioWork,
} from "@/lib/studio-data";
import { diffLines, diffStats } from "@/lib/text-diff";
import { LetriaClientError, streamLetria } from "@/lib/stream-letria";
import { BookPreview } from "@/components/book-preview";
import { Button } from "@/components/ui/button";
import { moveChapter } from "@/lib/creative-transfer";
import { ArrowDown, ArrowLeft, ArrowUp } from "lucide-react";
import { CreativeDesk } from "@/components/creative-desk";
import { StudioRichEditor, sanitizeStudioHtml } from "@/components/studio-rich-editor";
import { FerramentasWorkspace } from "@/routes/ferramentas";

type Tab = "manuscript" | "scenes" | "characters" | "world" | "timeline" | "map" | "editorial";

export const Route = createFileRoute("/estudio")({
  validateSearch: (s: Record<string, unknown>): { work?: string; chapter?: string; kind?: string; section?: string } => ({
    ...(typeof s["work"] === "string" ? { work: s["work"] } : {}),
    ...(typeof s["chapter"] === "string" ? { chapter: s["chapter"] } : {}),
    ...(typeof s["kind"] === "string" ? { kind: s["kind"] } : {}),
    ...(typeof s["section"] === "string" ? { section: s["section"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Estúdio de escrita — Letria" },
      { property: "og:title", content: "Estúdio de escrita — Letria" },
      { property: "og:description", content: "Escreva e organize sua obra, personagens, universo e cronologia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content: "Escreva e organize sua obra, personagens, universo e cronologia.",
      },
    ],
  }),
  component: Studio,
});

function slugifyWorkTitle(title: string) {
  return title.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "obra-sem-titulo";
}

function patchCharacter(
  list: StudioCharacter[],
  id: string,
  patch: Partial<StudioCharacter>,
): StudioCharacter[] {
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function Studio({ initialSlug }: { initialSlug?: string } = {}) {
  const target = useSearch({ strict: false }) as { work?: string; chapter?: string; kind?: string; section?: string };
  const navigate = useNavigate();
  const [library, setLibrary] = useState<StudioLibrary | null>(null);
  const [chatProjects, setChatProjects] = useState<{ id: string; title: string }[]>([]);
  const [activeChapterId, setActiveChapterId] = useState("");
  const [openChapterIds, setOpenChapterIds] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("manuscript");
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState("");
  const [review, setReview] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [compareChapterId, setCompareChapterId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [readingMode, setReadingMode] = useState(false);
  const [chapterPanelOpen, setChapterPanelOpen] = useState(false);
  const [showWorksLibrary, setShowWorksLibrary] = useState(false);

  const data: StudioWork | null = library ? getActiveWork(library) : null;

  const activeChapter =
    data?.chapters.find((chapter) => chapter.id === activeChapterId) ?? data?.chapters[0];
  const words = useMemo(() => (data ? countStudioWords(data) : 0), [data]);
  const searchHits = useMemo((): StudioSearchHit[] => {
    if (!data || !searchQuery.trim()) return [];
    return searchStudioWork(data, searchQuery, 40);
  }, [data, searchQuery]);
  const knowledge = useMemo(() => (data ? buildKnowledgeMap(data) : null), [data]);
  const plan = useMemo(() => getActivePlan(), []);

  function updateWork(patch: Partial<StudioWork>) {
    if (!library) return;
    setLibrary(upsertActiveWork(library, patch));
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await hydrateLocalData();
      if (cancelled) return;
      const existing = readStudio();
      const slugWork = initialSlug ? existing.works.find((w) => slugifyWorkTitle(w.title) === initialSlug) : undefined;
      const requestedWorkId = target.work || slugWork?.id;
      const studio = requestedWorkId && existing.works.some((w) => w.id === requestedWorkId) ? { ...existing, activeWorkId: requestedWorkId } : existing;
      setLibrary(studio);
      setShowWorksLibrary(!requestedWorkId);
      const work = getActiveWork(studio);
      const initialChapterId = work.chapters.find((c) => c.id === target.chapter)?.id ?? work.chapters[0]?.id ?? "";
      setActiveChapterId(initialChapterId);
      setOpenChapterIds(initialChapterId ? [initialChapterId] : []);
      setTab(target.kind === "Personagem" ? "characters" : target.kind === "Universo" ? "world" : target.kind === "Cronologia" ? "timeline" : target.kind === "Cena" ? "scenes" : "manuscript");
      setChatProjects(readProjects().map((p) => ({ id: p.id, title: p.title })));
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [target.work, target.chapter, target.kind]);

  useEffect(() => {
    if (!hydrated || !library) return;
    writeStudio(library);
  }, [library, hydrated]);

  function navigateToWork(work: StudioWork) {
    const slug = slugifyWorkTitle(work.title);
    void navigate({ to: `/estudio/${slug}` as never });
  }

  function selectWork(workId: string) {
    if (!library) return;
    const work = library.works.find((w) => w.id === workId);
    if (!work) return;
    setLibrary({ ...library, activeWorkId: workId });
    setShowWorksLibrary(false);
    setActiveChapterId(work.chapters[0]?.id ?? "");
    setOpenChapterIds(work.chapters[0]?.id ? [work.chapters[0].id] : []);
    setReview("");
    setCompareChapterId("");
    setTab("manuscript");
    navigateToWork(work);
  }

  function addWork() {
    if (!library) return;
    const work = createEmptyWork(`Nova obra ${library.works.length + 1}`);
    setShowWorksLibrary(false);
    setLibrary({
      ...library,
      version: 2,
      works: [work, ...library.works],
      activeWorkId: work.id,
    });
    setActiveChapterId(work.chapters[0]?.id ?? "");
    setOpenChapterIds(work.chapters[0]?.id ? [work.chapters[0].id] : []);
    setNotice("Nova obra criada. Vincule um projeto do Assistente para a memória ficar ligada.");
    navigateToWork(work);
  }

  function backToWorksLibrary() {
    void navigate({ to: "/estudio" });
    setShowWorksLibrary(true);
    setChapterPanelOpen(false);
    setReview("");
    setSearchQuery("");
  }

  function deleteActiveWork() {
    if (!library || !data) return;
    if (library.works.length <= 1) {
      setNotice("Precisa restar pelo menos uma obra no Estúdio.");
      return;
    }
    if (!window.confirm(`Excluir a obra “${data.title}”? Capítulos e fichas desta obra serão apagados.`)) {
      return;
    }
    const works = library.works.filter((w) => w.id !== data.id);
    const first = works[0];
    if (!first) return;
    setLibrary({ ...library, version: 2, works, activeWorkId: first.id });
    setActiveChapterId(first.chapters[0]?.id ?? "");
  }

  function linkProject(projectId: string) {
    if (!library || !data) return;
    const { linkedProjectId: _previous, ...unlinked } = data;
    const next = projectId ? { ...data, linkedProjectId: projectId } : unlinked;
    setLibrary({ ...library, works: library.works.map((w) => w.id === data.id ? { ...next, updatedAt: new Date().toISOString() } : w) });
    setNotice(
      projectId
        ? "Obra vinculada ao projeto do Assistente. A memória da Lia usará esse projeto."
        : "Vínculo com o Assistente removido.",
    );
  }

  function createAndLinkProject() {
    if (!data) return;
    const project = createProject(data.title || "Nova história");
    const projects = readProjects();
    writeProjects([project, ...projects]);
    setChatProjects([{ id: project.id, title: project.title }, ...chatProjects]);
    updateWork({ linkedProjectId: project.id });
    setNotice(`Projeto “${project.title}” criado no Assistente e vinculado a esta obra.`);
  }

  function updateChapter(patch: { title?: string; content?: string; contentHtml?: string }) {
    if (!activeChapter || !data) return;
    updateWork({
      chapters: data.chapters.map((chapter) =>
        chapter.id === activeChapter.id ? { ...chapter, ...patch } : chapter,
      ),
    });
  }

  function openChapter(chapterId: string) {
    setActiveChapterId(chapterId);
    setOpenChapterIds((current) => current.includes(chapterId) ? current : [...current, chapterId]);
    setChapterPanelOpen(false);
    setTab("manuscript");
  }

  function closeChapterTab(chapterId: string) {
    setOpenChapterIds((current) => {
      const next = current.filter((id) => id !== chapterId);
      if (activeChapterId === chapterId) {
        setActiveChapterId(next[next.length - 1] ?? data?.chapters[0]?.id ?? "");
      }
      return next;
    });
  }

  function addChapter() {
    if (!data) return;
    const chapter = {
      id: createId(),
      title: `Capítulo ${data.chapters.length + 1}`,
      content: "",
    };
    updateWork({ chapters: [...data.chapters, chapter] });
    setActiveChapterId(chapter.id);
    setOpenChapterIds((current) => current.includes(chapter.id) ? current : [...current, chapter.id]);
    setChapterPanelOpen(false);
    setTab("manuscript");
  }

  function addCharacter() {
    if (!data) return;
    updateWork({
      characters: [
        ...data.characters,
        {
          id: createId(),
          name: "Novo personagem",
          age: "",
          role: "",
          appearance: "",
          personality: "",
          description: "",
          relationships: "",
          secrets: "",
        },
      ],
    });
  }

  function addWorldNote() {
    if (!data) return;
    updateWork({
      world: [...data.world, { id: createId(), title: "Novo elemento do universo", content: "" }],
    });
  }

  function addEvent() {
    if (!data) return;
    updateWork({
      timeline: [
        ...data.timeline,
        { id: createId(), date: "", title: "Novo acontecimento", description: "" },
      ],
    });
  }

  function addScene() {
    if (!data) return;
    updateWork({
      scenes: [
        ...data.scenes,
        {
          id: createId(),
          title: `Cena ${(data.scenes?.length ?? 0) + 1}`,
          summary: "",
          chapterId: activeChapterId || data.chapters[0]?.id || "",
          characters: "",
          notes: "",
        },
      ],
    });
    setTab("scenes");
  }

  function openSearchHit(hit: StudioSearchHit) {
    if (hit.kind === "chapter" || hit.chapterId) {
      setActiveChapterId(hit.chapterId || hit.id);
      setTab("manuscript");
    } else if (hit.kind === "character") setTab("characters");
    else if (hit.kind === "world") setTab("world");
    else if (hit.kind === "timeline") setTab("timeline");
    else if (hit.kind === "scene") setTab("scenes");
    setSearchQuery("");
  }

  async function askAboutStory() {
    if (!data || !searchQuery.trim() || reviewing) return;
    setReview("");
    setNotice("");
    setReviewing(true);
    try {
      const context = buildStoryResearchContext(data, searchQuery.trim());
      await streamLetria(
        {
          tool: "revisao_literaria",
          text: context,
          instructions:
            "Você está respondendo uma pergunta do autor sobre A PRÓPRIA obra dele. Use só o contexto fornecido (capítulos, fichas, cenas, cronologia). Cite de onde tirou a informação (capítulo, personagem, cena). Se não estiver no material, diga claramente que não encontrou. Não invente fatos do livro.",
        },
        (chunk) => setReview((current) => current + chunk),
      );
      setNotice("Resposta com base nos documentos desta obra.");
    } catch (error) {
      setNotice(
        error instanceof LetriaClientError
          ? error.message
          : "Não foi possível consultar a obra agora.",
      );
    } finally {
      setReviewing(false);
    }
  }

  async function reviewChapter(dual = false) {
    if (!activeChapter?.content.trim() || reviewing) return;
    setReview("");
    setNotice("");
    setReviewing(true);
    try {
      let pass1 = "";
      await streamLetria(
        {
          tool: "revisao_literaria",
          text: activeChapter.content,
          instructions:
            "Faça uma revisão literária profissional, sem reescrever automaticamente o original. Avalie clareza, ritmo, fluidez, repetições, diálogos, coerência e força narrativa. Primeiro apresente observações específicas e depois sugestões práticas. Preserve a voz autoral.",
        },
        (chunk) => {
          pass1 += chunk;
          setReview(pass1);
        },
      );

      if (dual) {
        const contextBits = [
          `Capítulo: ${activeChapter.title}`,
          "",
          "Personagens da obra:",
          ...(data?.characters ?? []).map(
            (c) => `- ${c.name}${c.role ? ` (${c.role})` : ""}: ${(c.description || "").slice(0, 180)}`,
          ),
          "",
          "Cenas relacionadas:",
          ...(data?.scenes ?? [])
            .filter((s) => !s.chapterId || s.chapterId === activeChapter.id)
            .map((s) => `- ${s.title}: ${(s.summary || "").slice(0, 160)}`),
        ].join("\n");

        let pass2 = "";
        setReview((current) => current + "\n\n---\n\n**Segunda passagem · Continuidade e cânone**\n\n");
        await streamLetria(
          {
            tool: "revisao_literaria",
            text: `${contextBits}\n\n---\nTEXTO DO CAPÍTULO:\n${activeChapter.content}\n\n---\nREVISÃO LITERÁRIA ANTERIOR:\n${pass1}`,
            instructions:
              "Você é a segunda inteligência (revisora de continuidade). Compare o capítulo com as fichas e cenas. Aponte inconsistências de personalidade, cronologia, fatos e motivações. Não reescreva o capítulo inteiro; liste problemas e correções objetivas. Se estiver coerente, diga o que está sólido.",
          },
          (chunk) => {
            pass2 += chunk;
            setReview(
              `${pass1}\n\n---\n\n**Segunda passagem · Continuidade e cânone**\n\n${pass2}`,
            );
          },
        );
        setNotice("Revisão em duas etapas concluída (literária + continuidade).");
      }
    } catch (error) {
      setNotice(
        error instanceof LetriaClientError
          ? error.message
          : "Não foi possível revisar este capítulo agora.",
      );
    } finally {
      setReviewing(false);
    }
  }

  function exportDocx() {
    if (!data) return;
    downloadDocx(
      data.title || "obra-letria",
      data.title || "Obra",
      studioToDocxSections(data),
    );
    setNotice("DOCX baixado. Capítulos e fichas de personagens incluídos.");
  }

  function exportMarkdown() {
    if (!data) return;
    const md = studioToMarkdown(data);
    downloadTextFile(`${safeFilename(data.title, "obra")}.md`, md, "text/markdown;charset=utf-8");
    setNotice("Markdown da obra baixado.");
  }

  function exportEpub() {
    if (!data) return;
    downloadEpub(data.title || "obra-letria", data.title || "Obra", data.chapters);
    setNotice("EPUB baixado. Abra em um leitor de e-books para revisar a formatação.");
  }

  function exportCurrentChapter() {
    if (!activeChapter) return;
    const title = activeChapter.title || "capitulo";
    const md = `# ${title}\n\n${activeChapter.content || ""}\n`;
    downloadTextFile(`${safeFilename(title, "capitulo")}.md`, md, "text/markdown;charset=utf-8");
    setNotice(`Capítulo “${title}” exportado em Markdown.`);
  }

  function exportCurrentChapterDocx() {
    if (!activeChapter || !data) return;
    downloadDocx(activeChapter.title || "capitulo", activeChapter.title || "Capítulo", [
      { heading: activeChapter.title || "Capítulo", body: activeChapter.content || "" },
    ]);
    setNotice("Capítulo exportado em DOCX.");
  }

  function syncStudioToLiaMemory() {
    if (!data) return;
    const patch = studioToMemoryPatch(data);
    if (!Object.keys(patch).length) {
      setNotice("Não há personagens, universo ou cronologia preenchidos para enviar.");
      return;
    }
    const projects = readProjects();
    if (!projects.length) {
      setNotice("Nenhum projeto no Assistente. Crie e vincule um projeto a esta obra.");
      return;
    }
    const target = data.linkedProjectId
      ? projects.find((p) => p.id === data.linkedProjectId)
      : undefined;
    if (!target) {
      setNotice(
        "Esta obra não está vinculada a um projeto do Assistente. Escolha o vínculo acima ou crie um projeto.",
      );
      return;
    }
    writeProjects(
      projects.map((project) =>
        project.id === target.id
          ? {
              ...project,
              memory: { ...project.memory, ...patch },
              updatedAt: new Date().toISOString(),
            }
          : project,
      ),
    );
    const fields = [
      patch.characters && "personagens",
      patch.world && "universo",
      patch.continuity && "continuidade/cronologia",
    ]
      .filter(Boolean)
      .join(", ");
    setNotice(`Enviado ao projeto vinculado “${target.title}”: ${fields}.`);
  }

  const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
    { id: "manuscript", label: "Manuscrito", icon: BookOpen },
    { id: "scenes", label: "Cenas", icon: Clapperboard },
    { id: "characters", label: "Personagens", icon: Users },
    { id: "world", label: "Universo", icon: Globe2 },
    { id: "timeline", label: "Cronologia", icon: Clock3 },
    { id: "map", label: "Mapa", icon: Network },
    { id: "editorial", label: "Preparação", icon: BookOpen },
  ];

  if (!library || !data) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-muted-foreground">
        Carregando Estúdio…
      </main>
    );
  }

  if (showWorksLibrary) {
    return (
      <main className="mx-auto min-h-[calc(100vh-4rem)] w-full max-w-6xl px-4 py-8 pb-24">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold tracking-wide text-primary">LETRIA · ESTÚDIO</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Minhas obras</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Teu espaço para desenvolver histórias, organizar capítulos e trabalhar em cada manuscrito.</p>
          </div>
          <button type="button" onClick={addWork} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90">
            <Plus className="h-4 w-4"/> Criar nova obra
          </button>
        </header>
        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{library.works.length} {library.works.length === 1 ? "obra" : "obras"} na tua biblioteca</p>
        </div>
        {library.works.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-muted-foreground"/>
            <h2 className="mt-4 text-xl font-semibold">Tua próxima história começa aqui</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Cria uma obra para abrir o editor, adicionar capítulos e desenvolver o universo da história.</p>
            <button type="button" onClick={addWork} className="mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">Criar minha primeira obra</button>
          </section>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {library.works.map((work) => (
              <button key={work.id} type="button" onClick={() => selectWork(work.id)} className="group flex min-h-64 flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
                <div className="relative flex h-36 items-center justify-center overflow-hidden bg-gradient-to-br from-primary/15 via-muted to-secondary/30">
                  <div className="absolute inset-x-8 top-5 h-px bg-primary/20"/>
                  <BookOpen className="h-12 w-12 text-primary/70 transition group-hover:scale-105"/>
                  <span className="absolute bottom-3 right-4 rounded-full bg-background/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Obra</span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="line-clamp-2 text-lg font-semibold">{work.title || "Sem título"}</h2>
                  <p className="mt-2 text-xs text-muted-foreground">{work.chapters.length} {work.chapters.length === 1 ? "capítulo" : "capítulos"} · {work.characters.length} {work.characters.length === 1 ? "personagem" : "personagens"}</p>
                  <div className="mt-auto flex items-center justify-between pt-5 text-xs text-muted-foreground">
                    <span>Atualizada em {new Date(work.updatedAt).toLocaleDateString("pt-BR")}</span>
                    <span className="font-semibold text-primary">Abrir obra →</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    );
  }

  if (target.section === "write") return <CreativeDesk mode="write" />;
  if (target.section === "atelier") return <CreativeDesk mode="atelier" />;
  if (target.section === "tools") return <FerramentasWorkspace />;

  return (
    <main className={`studio-workspace mx-auto min-h-[calc(100vh-4rem)] w-full min-w-0 px-4 py-8 pb-28 transition-all ${readingMode ? "max-w-3xl" : "max-w-6xl"}`}>
      <div className="mb-6 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
        <div className="min-w-0">
          <button type="button" onClick={backToWorksLibrary} className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5"/> Todas as obras</button>
          <p className="text-sm font-medium text-primary">LETRIA · ESTÚDIO</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Seu espaço de criação</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manuscrito, personagens, universo e cronologia — salvos neste aparelho.
            A sincronização depende de conta e serviço de nuvem configurados.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setReadingMode((value) => !value)} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm hover:bg-muted" title="Alternar modo de leitura">{readingMode ? <EyeOff className="h-4 w-4"/> : <Eye className="h-4 w-4"/>}{readingMode ? "Sair da leitura" : "Modo leitura"}</button>
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <span className="font-semibold">{words.toLocaleString("pt-BR")}</span>
            <span className="text-muted-foreground">
              {" "}
              {words === 1 ? "palavra" : "palavras"} · {data.chapters.length}{" "}
              {data.chapters.length === 1 ? "capítulo" : "capítulos"}
            </span>
          </div>
          <Link
            to="/assistente"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            <MessageSquare className="h-4 w-4" /> Assistente
          </Link>
          <button
            type="button"
            onClick={exportMarkdown}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            <FileText className="h-4 w-4" /> Markdown
          </button>
          <button
            type="button"
            onClick={exportDocx}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            <Download className="h-4 w-4" /> DOCX
          </button>
          <button
            type="button"
            onClick={exportEpub}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            <BookOpen className="h-4 w-4" /> EPUB
          </button>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar na obra ou perguntar (ex.: quando X conheceu Y?)…"
            className="min-w-0 flex-1 bg-transparent outline-none"
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                void askAboutStory();
              }
            }}
          />
          <button
            type="button"
            disabled={!searchQuery.trim() || reviewing}
            onClick={() => void askAboutStory()}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
            title="Perguntar à Lia com base nos documentos desta obra"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {reviewing ? "Consultando…" : "Perguntar na obra"}
          </button>
        </div>
        {searchQuery.trim() && (
          <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border bg-card p-2 text-sm">
            {searchHits.length === 0 ? (
              <p className="px-2 py-1 text-muted-foreground">
                Nenhum trecho literal. Use “Perguntar na obra” para a Lia cruzar fichas e cenas.
              </p>
            ) : (
              searchHits.map((hit) => (
                <button
                  key={`${hit.kind}-${hit.id}`}
                  type="button"
                  onClick={() => openSearchHit(hit)}
                  className="block w-full rounded-lg px-2 py-1.5 text-left hover:bg-muted"
                >
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {hit.kind === "chapter"
                      ? "capítulo"
                      : hit.kind === "character"
                        ? "personagem"
                        : hit.kind === "world"
                          ? "universo"
                          : hit.kind === "timeline"
                            ? "cronologia"
                            : "cena"}
                  </span>
                  <span className="ml-2 font-medium">{hit.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    …{hit.snippet}…
                  </span>
                </button>
              ))
            )}
          </div>
        )}
        {review && (
          <div className="mt-3 rounded-xl border border-border bg-card p-4 text-sm">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">Resposta sobre a obra</p>
              <button
                type="button"
                onClick={() => setReview("")}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Fechar
              </button>
            </div>
            <div className="whitespace-pre-wrap leading-relaxed">{review}</div>
          </div>
        )}
      </div>

      <div className="mb-4 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[12rem] flex-1 text-xs text-muted-foreground">
            OBRA ATIVA
            <select
              value={library.activeWorkId}
              onChange={(event) => selectWork(event.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            >
              {library.works.map((work) => (
                <option key={work.id} value={work.id}>
                  {work.title || "Sem título"}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={addWork}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            <Plus className="h-3.5 w-3.5" /> Nova obra
          </button>
          <button
            type="button"
            onClick={deleteActiveWork}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" /> Excluir obra
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="min-w-[12rem] flex-1 text-xs text-muted-foreground">
            PROJETO DO ASSISTENTE (MEMÓRIA)
            <select
              value={data.linkedProjectId ?? ""}
              onChange={(event) => linkProject(event.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="">Sem vínculo</option>
              {chatProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={createAndLinkProject}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            Criar projeto e vincular
          </button>
        </div>
      </div>

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">
            TÍTULO DA OBRA
          </span>
          <input
            value={data.title}
            onChange={(event) => updateWork({ title: event.target.value })}
            onBlur={() => data && navigateToWork(data)}
            className="w-full bg-transparent text-xl font-semibold outline-none"
            placeholder="Dê um nome à sua história"
          />
        </label>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Save className="h-4 w-4 shrink-0" /> Salvamento automático neste aparelho
        </div>
      </div>

      {notice && (
        <p className="mb-4 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">{notice}</p>
      )}

      {!readingMode && <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Áreas do estúdio">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${tab === id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>}

      {tab === "manuscript" && (
        <div className={readingMode ? "mx-auto min-w-0 max-w-3xl" : "min-w-0"}>
          {!readingMode && <div className="mb-3 flex items-center justify-between gap-3 lg:hidden">
            <button type="button" onClick={() => setChapterPanelOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium shadow-sm" aria-expanded={chapterPanelOpen} aria-controls="studio-chapter-drawer">
              <PanelLeftOpen className="h-4 w-4" /> Capítulos
            </button>
            <span className="min-w-0 truncate text-xs text-muted-foreground">{activeChapter?.title || "Sem título"}</span>
          </div>}
          {!readingMode && <div className="mb-3 flex gap-1 overflow-x-auto border-b border-border pb-2" role="tablist" aria-label="Documentos abertos">
            {openChapterIds.map((chapterId) => {
              const chapter = data.chapters.find((item) => item.id === chapterId);
              if (!chapter) return null;
              return <div key={chapter.id} className={`flex max-w-56 shrink-0 items-center gap-1 rounded-t-lg border-b-2 px-2 ${chapter.id === activeChapter?.id ? "border-primary bg-card" : "border-transparent hover:bg-muted"}`}>
                <button type="button" role="tab" aria-selected={chapter.id === activeChapter?.id} onClick={() => setActiveChapterId(chapter.id)} className={`min-w-0 truncate py-2 text-sm ${chapter.id === activeChapter?.id ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{chapter.title || "Sem título"}</button>
                <button type="button" onClick={() => closeChapterTab(chapter.id)} className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Fechar ${chapter.title || "documento"}`}><X className="h-3 w-3" /></button>
              </div>;
            })}
            <button type="button" onClick={addChapter} className="shrink-0 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Criar capítulo" title="Novo capítulo"><Plus className="h-4 w-4" /></button>
          </div>}
          <div className={readingMode ? "mx-auto min-w-0 max-w-3xl" : "grid min-w-0 gap-4 lg:grid-cols-[250px_minmax(0,1fr)]"}>
          <aside className="hidden rounded-2xl border border-border bg-card p-3 shadow-sm lg:block">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Capítulos</h2>
              <button
                type="button"
                onClick={addChapter}
                aria-label="Adicionar capítulo"
                className="rounded-lg p-2 hover:bg-muted"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-1">
              {data.chapters.map((chapter, index) => (
                <div key={chapter.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1">
                  <Button variant={chapter.id === activeChapter?.id ? "secondary" : "ghost"} onClick={() => openChapter(chapter.id)} className="h-auto min-w-0 justify-start whitespace-normal px-2 py-2 text-left">
                    <span className="shrink-0 text-muted-foreground">{index + 1}.</span><span className="min-w-0 break-words">{chapter.title || "Sem título"}</span>
                  </Button>
                  <div className="flex shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-7" aria-label={`Mover ${chapter.title || "capítulo"} para cima`} title="Mover capítulo para cima" disabled={index === 0} onClick={() => updateWork({ chapters: moveChapter(data.chapters, chapter.id, -1) })}><ArrowUp /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-7" aria-label={`Mover ${chapter.title || "capítulo"} para baixo`} title="Mover capítulo para baixo" disabled={index === data.chapters.length - 1} onClick={() => updateWork({ chapters: moveChapter(data.chapters, chapter.id, 1) })}><ArrowDown /></Button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
          <section className={readingMode ? "min-w-0 rounded-2xl bg-background px-2 py-8 sm:px-8" : "min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm"}>
            {!readingMode && <input
              value={activeChapter?.title ?? ""}
              onChange={(event) => updateChapter({ title: event.target.value })}
              placeholder="Título do capítulo"
              className="mb-4 w-full border-b border-border bg-transparent pb-3 text-2xl font-semibold outline-none"
            />}
            {readingMode && <h2 className="mb-8 text-center font-serif text-3xl font-semibold">{activeChapter?.title || "Sem título"}</h2>}
            {readingMode ? <article className="studio-reading-content font-serif text-lg leading-[2.05]" dangerouslySetInnerHTML={{ __html: activeChapter?.contentHtml ? sanitizeStudioHtml(activeChapter.contentHtml) : (activeChapter?.content ? activeChapter.content.split(/\n\s*\n/).map((paragraph) => `<p>${paragraph.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`).join("") : "<p>Este capítulo ainda não tem conteúdo.</p>") }} /> : <StudioRichEditor
              key={activeChapter?.id ?? "empty-chapter"}
              chapterId={activeChapter?.id ?? "empty-chapter"}
              html={activeChapter?.contentHtml ?? ""}
              plainText={activeChapter?.content ?? ""}
              onChange={({ html, text }) => updateChapter({ content: text, contentHtml: html })}
            />}
            {!readingMode && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <span className="text-xs text-muted-foreground">
                {(activeChapter?.content.trim()
                  ? activeChapter.content.trim().split(/\s+/).length
                  : 0
                ).toLocaleString("pt-BR")}{" "}
                palavras neste capítulo
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportCurrentChapter}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <FileText className="h-3.5 w-3.5" /> Cap. MD
                </button>
                <button
                  type="button"
                  onClick={exportCurrentChapterDocx}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <Download className="h-3.5 w-3.5" /> Cap. DOCX
                </button>
                <button
                  type="button"
                  onClick={() => void reviewChapter(false)}
                  disabled={reviewing || !activeChapter?.content.trim()}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  {reviewing ? "Analisando..." : "Revisar com a Lia"}
                </button>
                <button
                  type="button"
                  onClick={() => void reviewChapter(true)}
                  disabled={reviewing || !activeChapter?.content.trim()}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
                  title="Duas etapas: revisão literária + continuidade/cânone"
                >
                  2 etapas
                </button>
              </div>
            </div>}
            {!readingMode && review && (
              <div className="mt-5 rounded-xl bg-muted/60 p-4">
                <h3 className="mb-2 font-semibold">Análise literária da Lia</h3>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-6">{review}</pre>
              </div>
            )}
            {!readingMode && <div className="mt-5 rounded-xl border border-border p-4">
              <h3 className="mb-2 text-sm font-semibold">Diff entre capítulos</h3>
              <label className="mb-2 block text-xs text-muted-foreground">
                Comparar o capítulo atual com:
                <select
                  value={compareChapterId}
                  onChange={(event) => setCompareChapterId(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Escolha um capítulo…</option>
                  {data.chapters
                    .filter((chapter) => chapter.id !== activeChapter?.id)
                    .map((chapter) => (
                      <option key={chapter.id} value={chapter.id}>
                        {chapter.title || "Sem título"}
                      </option>
                    ))}
                </select>
              </label>
              {compareChapterId && activeChapter && (
                <div className="mt-2 max-h-48 overflow-y-auto rounded-md bg-muted/50 p-2 font-mono text-[11px] leading-4">
                  {(() => {
                    const other = data.chapters.find((c) => c.id === compareChapterId);
                    if (!other) return null;
                    const lines = diffLines(other.content, activeChapter.content);
                    const stats = diffStats(lines);
                    return (
                      <>
                        <p className="mb-1 text-xs text-muted-foreground">
                          +{stats.added} / −{stats.removed} (atual vs escolhido)
                        </p>
                        {lines.slice(0, 100).map((line, i) => (
                          <div
                            key={`ch-diff-${i}`}
                            className={
                              line.type === "add"
                                ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                                : line.type === "del"
                                  ? "bg-rose-500/15 text-rose-800 dark:text-rose-300"
                                  : "text-muted-foreground"
                            }
                          >
                            {line.type === "add" ? "+ " : line.type === "del" ? "− " : "  "}
                            {line.text || " "}
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>}
          </section>
          </div>
          {chapterPanelOpen && !readingMode && <div className="fixed inset-0 z-[80] bg-black/40 lg:hidden" role="presentation" onClick={() => setChapterPanelOpen(false)}>
            <aside id="studio-chapter-drawer" role="dialog" aria-modal="true" aria-label="Navegação de capítulos" className="h-full w-[min(86vw,340px)] overflow-y-auto border-r border-border bg-card p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Sua obra</p><h2 className="mt-1 font-serif text-xl font-semibold">Capítulos</h2></div><button type="button" onClick={() => setChapterPanelOpen(false)} className="rounded-full p-2 hover:bg-muted" aria-label="Fechar painel de capítulos"><X className="h-5 w-5" /></button></div>
              <button type="button" onClick={addChapter} className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm font-medium hover:bg-muted"><Plus className="h-4 w-4" /> Novo capítulo</button>
              <div className="grid gap-1">{data.chapters.map((chapter, index) => <div key={chapter.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1"><Button variant={chapter.id === activeChapter?.id ? "secondary" : "ghost"} onClick={() => openChapter(chapter.id)} className="h-auto min-w-0 justify-start whitespace-normal px-3 py-3 text-left"><span className="mr-2 text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 break-words">{chapter.title || "Sem título"}</span></Button><div className="flex"><Button variant="ghost" size="icon" className="h-8 w-7" aria-label="Mover capítulo para cima" disabled={index === 0} onClick={() => updateWork({ chapters: moveChapter(data.chapters, chapter.id, -1) })}><ArrowUp /></Button><Button variant="ghost" size="icon" className="h-8 w-7" aria-label="Mover capítulo para baixo" disabled={index === data.chapters.length - 1} onClick={() => updateWork({ chapters: moveChapter(data.chapters, chapter.id, 1) })}><ArrowDown /></Button></div></div>)}</div>
            </aside>
          </div>}
        </div>
      )}

      {tab === "scenes" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Cenas</h2>
              <p className="text-sm text-muted-foreground">
                Planeje beats e momentos. Pode vincular cada cena a um capítulo do manuscrito.
              </p>
            </div>
            <button
              type="button"
              onClick={addScene}
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              <Plus className="h-4 w-4" /> Nova cena
            </button>
          </div>
          {(data.scenes ?? []).length === 0 ? (
            <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
              Nenhuma cena ainda. Crie a primeira para organizar o arco.
            </p>
          ) : (
            <div className="grid gap-4">
              {(data.scenes ?? []).map((scene) => (
                <article key={scene.id} className="rounded-xl border border-border p-4">
                  <div className="mb-3 flex gap-2">
                    <input
                      value={scene.title}
                      onChange={(event) =>
                        updateWork({
                          scenes: (data.scenes ?? []).map((item) =>
                            item.id === scene.id
                              ? { ...item, title: event.target.value }
                              : item,
                          ),
                        })
                      }
                      className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
                      placeholder="Título da cena"
                    />
                    <button
                      type="button"
                      aria-label="Excluir cena"
                      onClick={() =>
                        updateWork({
                          scenes: (data.scenes ?? []).filter((item) => item.id !== scene.id),
                        })
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <label className="mb-3 block text-xs text-muted-foreground">
                    Capítulo vinculado
                    <select
                      value={scene.chapterId || ""}
                      onChange={(event) =>
                        updateWork({
                          scenes: (data.scenes ?? []).map((item) =>
                            item.id === scene.id
                              ? { ...item, chapterId: event.target.value }
                              : item,
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    >
                      <option value="">Sem capítulo</option>
                      {data.chapters.map((chapter) => (
                        <option key={chapter.id} value={chapter.id}>
                          {chapter.title || "Sem título"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mb-3 block text-xs text-muted-foreground">
                    Resumo / beats
                    <textarea
                      value={scene.summary}
                      onChange={(event) =>
                        updateWork({
                          scenes: (data.scenes ?? []).map((item) =>
                            item.id === scene.id
                              ? { ...item, summary: event.target.value }
                              : item,
                          ),
                        })
                      }
                      rows={3}
                      className="mt-1 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                      placeholder="O que acontece nesta cena?"
                    />
                  </label>
                  <label className="mb-3 block text-xs text-muted-foreground">
                    Personagens
                    <input
                      value={scene.characters}
                      onChange={(event) =>
                        updateWork({
                          scenes: (data.scenes ?? []).map((item) =>
                            item.id === scene.id
                              ? { ...item, characters: event.target.value }
                              : item,
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                      placeholder="Quem aparece?"
                    />
                  </label>
                  <label className="block text-xs text-muted-foreground">
                    Notas
                    <textarea
                      value={scene.notes}
                      onChange={(event) =>
                        updateWork({
                          scenes: (data.scenes ?? []).map((item) =>
                            item.id === scene.id
                              ? { ...item, notes: event.target.value }
                              : item,
                          ),
                        })
                      }
                      rows={2}
                      className="mt-1 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                      placeholder="Lembretes, tom, o que não pode faltar…"
                    />
                  </label>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "editorial" && <BookPreview key={data.id} work={data} />}

      {tab === "characters" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Banco de personagens</h2>
              <p className="text-sm text-muted-foreground">
                Fichas separadas. Envie para a memória da Lia quando quiser usar no chat.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={syncStudioToLiaMemory}
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                <Sparkles className="h-4 w-4" /> Enviar Estúdio → memória da Lia
              </button>
              <button
                type="button"
                onClick={addCharacter}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
              >
                <Plus className="h-4 w-4" /> Adicionar
              </button>
            </div>
          </div>
          {data.characters.length === 0 && (
            <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
              Suas fichas de personagens aparecerão aqui.
            </p>
          )}
          <div className="grid gap-4">
            {data.characters.map((character) => (
              <article key={character.id} className="rounded-xl border border-border p-4">
                <div className="mb-3 flex gap-2">
                  <input
                    aria-label="Nome do personagem"
                    value={character.name}
                    onChange={(event) =>
                      updateWork({
                        characters: patchCharacter(data.characters, character.id, {
                          name: event.target.value,
                        }),
                      })
                    }
                    className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
                    placeholder="Nome"
                  />
                  <button
                    type="button"
                    aria-label="Excluir personagem"
                    onClick={() =>
                      updateWork({
                        characters: data.characters.filter((item) => item.id !== character.id),
                      })
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mb-3 grid gap-3 sm:grid-cols-3">
                  <label className="text-xs text-muted-foreground">
                    Papel
                    <input
                      value={character.role}
                      onChange={(event) =>
                        updateWork({characters: patchCharacter(data.characters, character.id, {
                            role: event.target.value,
                          }),
                        })
                      }
                      placeholder="Protagonista, antagonista…"
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="text-xs text-muted-foreground">
                    Idade
                    <input
                      value={character.age}
                      onChange={(event) =>
                        updateWork({characters: patchCharacter(data.characters, character.id, {
                            age: event.target.value,
                          }),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="text-xs text-muted-foreground">
                    Aparência
                    <input
                      value={character.appearance}
                      onChange={(event) =>
                        updateWork({characters: patchCharacter(data.characters, character.id, {
                            appearance: event.target.value,
                          }),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="text-xs text-muted-foreground">
                    Personalidade
                    <textarea
                      value={character.personality}
                      onChange={(event) =>
                        updateWork({characters: patchCharacter(data.characters, character.id, {
                            personality: event.target.value,
                          }),
                        })
                      }
                      rows={3}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="text-xs text-muted-foreground">
                    Descrição / história
                    <textarea
                      value={character.description}
                      onChange={(event) =>
                        updateWork({characters: patchCharacter(data.characters, character.id, {
                            description: event.target.value,
                          }),
                        })
                      }
                      rows={3}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="text-xs text-muted-foreground">
                    Relações
                    <textarea
                      value={character.relationships}
                      onChange={(event) =>
                        updateWork({characters: patchCharacter(data.characters, character.id, {
                            relationships: event.target.value,
                          }),
                        })
                      }
                      rows={2}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="text-xs text-muted-foreground">
                    Segredos (uso interno)
                    <textarea
                      value={character.secrets}
                      onChange={(event) =>
                        updateWork({characters: patchCharacter(data.characters, character.id, {
                            secrets: event.target.value,
                          }),
                        })
                      }
                      rows={2}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "world" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Universo</h2>
              <p className="text-sm text-muted-foreground">Lugares, regras, objetos, facções.</p>
            </div>
            <button
              type="button"
              onClick={addWorldNote}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </button>
          </div>
          <div className="grid gap-3">
            {data.world.map((note) => (
              <article key={note.id} className="rounded-xl border border-border p-4">
                <div className="mb-2 flex gap-2">
                  <input
                    value={note.title}
                    onChange={(event) =>
                      updateWork({
                        world: data.world.map((item) =>
                          item.id === note.id ? { ...item, title: event.target.value } : item,
                        ),
                      })
                    }
                    className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateWork({
                        world: data.world.filter((item) => item.id !== note.id),
                      })
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  value={note.content}
                  onChange={(event) =>
                    updateWork({
                      world: data.world.map((item) =>
                        item.id === note.id ? { ...item, content: event.target.value } : item,
                      ),
                    })
                  }
                  rows={4}
                  className="w-full resize-y bg-transparent text-sm outline-none"
                />
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "timeline" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Cronologia</h2>
              <p className="text-sm text-muted-foreground">Marcos da história em ordem.</p>
            </div>
            <button
              type="button"
              onClick={addEvent}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </button>
          </div>
          <div className="grid gap-3">
            {data.timeline.map((event) => (
              <article key={event.id} className="rounded-xl border border-border p-4">
                <div className="mb-2 flex flex-wrap gap-2">
                  <input
                    value={event.date}
                    onChange={(e) =>
                      updateWork({
                        timeline: data.timeline.map((item) =>
                          item.id === event.id ? { ...item, date: e.target.value } : item,
                        ),
                      })
                    }
                    placeholder="Data / época"
                    className="w-40 rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                  />
                  <input
                    value={event.title}
                    onChange={(e) =>
                      updateWork({
                        timeline: data.timeline.map((item) =>
                          item.id === event.id ? { ...item, title: e.target.value } : item,
                        ),
                      })
                    }
                    className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                    placeholder="Título do acontecimento"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateWork({
                        timeline: data.timeline.filter((item) => item.id !== event.id),
                      })
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  value={event.description}
                  onChange={(e) =>
                    updateWork({
                      timeline: data.timeline.map((item) =>
                        item.id === event.id ? { ...item, description: e.target.value } : item,
                      ),
                    })
                  }
                  rows={3}
                  className="w-full resize-y bg-transparent text-sm outline-none"
                  placeholder="O que acontece"
                />
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "map" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Mapa de conhecimento</h2>
            <p className="text-sm text-muted-foreground">
              Relações derivadas das fichas (campo Relações), cenas e elementos do universo.
              Preencha as fichas para enriquecer o mapa. Plano atual: {plan.label}.
            </p>
          </div>
          {!knowledge || (knowledge.nodes.length === 0 && knowledge.edges.length === 0) ? (
            <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
              Ainda não há nós suficientes. Adicione personagens com relações ou cenas com elenco.
            </p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Elementos ({knowledge.nodes.length})</h3>
                <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
                  {knowledge.nodes.map((node) => (
                    <li
                      key={node.id}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-1.5"
                    >
                      <span className="font-medium">{node.label}</span>
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        {node.kind === "character"
                          ? "personagem"
                          : node.kind === "scene"
                            ? "cena"
                            : node.kind === "place"
                              ? "lugar"
                              : node.kind === "event"
                                ? "evento"
                                : "outro"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Ligações ({knowledge.edges.length})</h3>
                {knowledge.edges.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma ligação explícita. Use o campo Relações nas fichas (ex.: “irmã de
                    Nagisa”) ou liste personagens nas cenas.
                  </p>
                ) : (
                  <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
                    {knowledge.edges.map((edge) => {
                      const from = knowledge.nodes.find((n) => n.id === edge.from)?.label ?? "?";
                      const to = knowledge.nodes.find((n) => n.id === edge.to)?.label ?? "?";
                      return (
                        <li key={edge.id} className="rounded-lg border border-border px-3 py-1.5">
                          <span className="font-medium">{from}</span>
                          <span className="text-muted-foreground"> → </span>
                          <span className="font-medium">{to}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {edge.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
