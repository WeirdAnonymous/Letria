import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Clock3, FileDown, Globe2, Plus, Save, Sparkles, Trash2, Users } from "lucide-react";
import { streamLetria, LetriaClientError } from "@/lib/stream-letria";
import { createId } from "@/lib/local-data";
import { createDocx } from "@/lib/docx-export";
import { startStudioCloudSync, type StudioCloudState } from "@/lib/studio-cloud-sync";
import { getSupabase } from "@/lib/supabase";
import type { StudioData, Character, Chapter } from "@/lib/studio-types";


const GUEST_STORAGE_KEY = "letria.studio.v1";
const storageKeyFor = (userId: string | null) => userId ? `letria.studio.v1:${userId}` : GUEST_STORAGE_KEY;
const updatedAtKeyFor = (userId: string | null) => userId ? `letria.studio.updatedAt:${userId}` : "letria.studio.updatedAt";
const initialData: StudioData = {
  title: "Minha primeira obra",
  chapters: [{ id: "chapter-first", title: "Capítulo 1", content: "" }],
  characters: [],
  world: [],
  timeline: [],
};
type Tab = "manuscript" | "characters" | "relationships" | "world" | "timeline";

export const Route = createFileRoute("/estudio")({
  head: () => ({
    meta: [
      { title: "Estúdio de escrita — Letria" },
      {
        name: "description",
        content: "Escreva e organize sua obra, personagens, universo e cronologia.",
      },
    ],
  }),
  component: Studio,
});

function Studio() {
  const [data, setData] = useState<StudioData>(initialData);
  const [activeChapterId, setActiveChapterId] = useState(initialData.chapters[0]!.id);
  const [tab, setTab] = useState<Tab>("manuscript");
  const [hydrated, setHydrated] = useState(false);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [legacyAvailable, setLegacyAvailable] = useState(false);
  const [notice, setNotice] = useState("");
  const [review, setReview] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [cloudState, setCloudState] = useState<StudioCloudState>("local");
  const [cloudMessage, setCloudMessage] = useState("Salvamento automático neste aparelho.");
  const cloudSyncRef = useRef<{ scheduleSave: () => void; dispose: () => void } | null>(null);
  const dataRef = useRef<StudioData>(initialData);
  const lastSavedScope = useRef<string | null>(null);
  const activeChapter =
    data.chapters.find((chapter) => chapter.id === activeChapterId) ?? data.chapters[0];
  const words = useMemo(
    () =>
      data.chapters.reduce(
        (sum, chapter) =>
          sum + (chapter.content.trim() ? chapter.content.trim().split(/\s+/).length : 0),
        0,
      ),
    [data.chapters],
  );

  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();

    const activateAccount = (userId: string | null) => {
      if (!alive) return;
      setAccountId(userId);
      const key = storageKeyFor(userId);
      try {
        const saved = localStorage.getItem(key);
        const parsed = saved ? JSON.parse(saved) as Partial<StudioData> : null;
        const next = parsed ? { ...initialData, ...parsed } as StudioData : initialData;
        if (!Array.isArray(next.chapters) || next.chapters.length === 0)
          next.chapters = initialData.chapters;
        setData(next);
        setActiveChapterId(next.chapters[0]!.id);
        // Dados antigos ficam como rascunho local e só entram na conta por ação explícita.
        setLegacyAvailable(Boolean(userId && !saved && localStorage.getItem(GUEST_STORAGE_KEY)));
      } catch {
        setNotice("Não consegui carregar os dados salvos neste navegador.");
        setData(initialData);
        setLegacyAvailable(false);
      }
      setHydrated(true);
    };

    if (!supabase) {
      activateAccount(null);
      return () => { alive = false; };
    }

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => activateAccount(session?.user.id ?? null), 0);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) setNotice("Não foi possível verificar a conta. O Estúdio ficará salvo localmente.");
      activateAccount(data.session?.user.id ?? null);
    }).catch(() => activateAccount(null));

    return () => {
      alive = false;
      authListener.subscription.unsubscribe();
    };
  }, []);


  useEffect(() => {
    if (!hydrated) return;
    const sync = startStudioCloudSync(
      () => dataRef.current,
      (remote) => {
        setData(remote);
        setActiveChapterId(remote.chapters[0]?.id ?? initialData.chapters[0]!.id);
      },
      (state, message) => { setCloudState(state); if (message) setCloudMessage(message); },
    );
    cloudSyncRef.current = sync;
    return () => { sync.dispose(); cloudSyncRef.current = null; };
  }, [hydrated]);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const scope = accountId ?? "guest";
      localStorage.setItem(storageKeyFor(accountId), JSON.stringify(data));
      // Ao trocar de conta, grava o cache daquela conta sem marcá-lo como edição nova.
      // Isso impede que o estado inicial sobrescreva os dados remotos antes do carregamento.
      if (lastSavedScope.current !== scope) {
        lastSavedScope.current = scope;
      } else {
        localStorage.setItem(updatedAtKeyFor(accountId), String(Date.now()));
        cloudSyncRef.current?.scheduleSave();
      }
    } catch {
      setNotice(
        "O armazenamento do navegador está cheio. Exporte ou copie seu texto para evitar perda.",
      );
    }
  }, [data, hydrated, accountId]);

  function updateChapter(patch: Partial<Chapter>) {
    if (!activeChapter) return;
    setData((current) => ({
      ...current,
      chapters: current.chapters.map((chapter) =>
        chapter.id === activeChapter.id ? { ...chapter, ...patch } : chapter,
      ),
    }));
  }

  function addChapter() {
    const chapter = { id: createId(), title: `Capítulo ${data.chapters.length + 1}`, content: "" };
    setData((current) => ({ ...current, chapters: [...current.chapters, chapter] }));
    setActiveChapterId(chapter.id);
    setTab("manuscript");
  }

  function addCharacter() {
    setData((current) => ({
      ...current,
      characters: [
        ...current.characters,
        { id: createId(), name: "Novo personagem", age: "", description: "", backstory: "", personality: "", goals: "", voice: "", relationships: "" },
      ],
    }));
  }
  function addWorldNote() {
    setData((current) => ({
      ...current,
      world: [
        ...current.world,
        { id: createId(), title: "Novo elemento do universo", content: "" },
      ],
    }));
  }
  function exportDocx() {
    const blob = createDocx(data.title || "Minha obra", data.chapters);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(data.title || "minha-obra").replace(/[^a-z0-9-_]+/gi, "-")}.docx`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("Documento DOCX preparado para exportação.");
  }

  function importLegacyDraft() {
    if (!accountId) return;
    try {
      const raw = localStorage.getItem(GUEST_STORAGE_KEY);
      if (!raw) { setLegacyAvailable(false); return; }
      const parsed = JSON.parse(raw) as Partial<StudioData>;
      const imported = { ...initialData, ...parsed } as StudioData;
      if (!Array.isArray(imported.chapters) || imported.chapters.length === 0)
        imported.chapters = initialData.chapters;
      setData(imported);
      setActiveChapterId(imported.chapters[0]!.id);
      // A cópia passa a pertencer ao cache desta conta; não deve reaparecer no modo visitante.
      localStorage.removeItem(GUEST_STORAGE_KEY);
      localStorage.removeItem("letria.studio.updatedAt");
      setLegacyAvailable(false);
      setNotice("Rascunho local importado. Aguarde a confirmação de sincronização na nuvem.");
    } catch {
      setNotice("Não foi possível importar o rascunho local.");
    }
  }

  function addEvent() {
    setData((current) => ({
      ...current,
      timeline: [
        ...current.timeline,
        { id: createId(), date: "", title: "Novo acontecimento", description: "" },
      ],
    }));
  }

  async function reviewChapter() {
    if (!activeChapter?.content.trim() || reviewing) return;
    setReview("");
    setNotice("");
    setReviewing(true);
    try {
      await streamLetria(
        {
          tool: "revisao_literaria",
          text: activeChapter.content,
          instructions:
            "Faça uma revisão literária profissional, sem reescrever automaticamente o original. Avalie clareza, ritmo, fluidez, repetições, diálogos, coerência e força narrativa. Primeiro apresente observações específicas e depois sugestões práticas. Preserve a voz autoral.",
        },
        (chunk) => setReview((current) => current + chunk),
      );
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

  const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
    { id: "manuscript", label: "Manuscrito", icon: BookOpen },
    { id: "characters", label: "Personagens", icon: Users },
    { id: "relationships", label: "Relações", icon: Users },
    { id: "world", label: "Universo", icon: Globe2 },
    { id: "timeline", label: "Cronologia", icon: Clock3 },
  ];

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">LETRIA · ESTÚDIO</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Seu espaço de criação</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Escreva a obra e mantenha os elementos importantes organizados.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <span className="font-semibold">{words.toLocaleString("pt-BR")}</span>
          <span className="text-muted-foreground">
            {" "}
            {words === 1 ? "palavra" : "palavras"} · {data.chapters.length}{" "}
            {data.chapters.length === 1 ? "capítulo" : "capítulos"}
          </span>
        </div>
      </div>
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">
            TÍTULO DA OBRA
          </span>
          <input
            value={data.title}
            onChange={(event) => setData((current) => ({ ...current, title: event.target.value }))}
            className="w-full bg-transparent text-xl font-semibold outline-none"
            placeholder="Dê um nome à sua história"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={exportDocx} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted">
            <FileDown className="h-4 w-4" /> Exportar DOCX
          </button>
          <div className="flex items-center gap-2 text-xs text-muted-foreground" role="status" aria-live="polite">
            <Save className="h-4 w-4" />
            {cloudState === "saving" ? "Sincronizando…" : cloudState === "synced" ? "Salvo na nuvem" : accountId ? "Salvo neste aparelho · aguardando nuvem" : "Modo local · entre para sincronizar"}
          </div>
        </div>
      </div>
      {accountId && legacyAvailable && (
        <div className="mb-3 flex flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">Encontramos um rascunho antigo neste navegador.</p>
            <p className="text-xs text-muted-foreground">Ele ainda não pertence a esta conta. Importa apenas se reconheceres que é teu.</p>
          </div>
          <button onClick={importLegacyDraft} className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground">Importar para esta conta</button>
        </div>
      )}
      {cloudMessage && <p className="mb-3 text-xs text-muted-foreground" role="status">{cloudMessage}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">{notice}</p>}
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Áreas do estúdio">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${tab === id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "manuscript" && (
        <div className="grid gap-4 lg:grid-cols-[230px_1fr]">
          <aside className="rounded-2xl border border-border bg-card p-3">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Capítulos</h2>
              <button
                onClick={addChapter}
                aria-label="Adicionar capítulo"
                className="rounded-lg p-2 hover:bg-muted"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-1">
              {data.chapters.map((chapter, index) => (
                <button
                  key={chapter.id}
                  onClick={() => setActiveChapterId(chapter.id)}
                  className={`rounded-lg px-3 py-2 text-left text-sm ${chapter.id === activeChapter?.id ? "bg-secondary font-medium text-secondary-foreground" : "hover:bg-muted"}`}
                >
                  <span className="mr-2 text-muted-foreground">{index + 1}.</span>
                  {chapter.title || "Sem título"}
                </button>
              ))}
            </div>
          </aside>
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
            <input
              value={activeChapter?.title ?? ""}
              onChange={(event) => updateChapter({ title: event.target.value })}
              placeholder="Título do capítulo"
              className="mb-4 w-full border-b border-border bg-transparent pb-3 text-2xl font-semibold outline-none"
            />
            <textarea
              value={activeChapter?.content ?? ""}
              onChange={(event) => updateChapter({ content: event.target.value })}
              placeholder="Comece a escrever aqui..."
              className="min-h-[420px] w-full resize-y bg-transparent text-base leading-8 outline-none"
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <span className="text-xs text-muted-foreground">
                {(activeChapter?.content.trim()
                  ? activeChapter.content.trim().split(/\s+/).length
                  : 0
                ).toLocaleString("pt-BR")}{" "}
                palavras neste capítulo
              </span>
              <button
                onClick={() => void reviewChapter()}
                disabled={reviewing || !activeChapter?.content.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {reviewing ? "Analisando..." : "Revisar com a Lia"}
              </button>
            </div>
            {review && (
              <div className="mt-5 rounded-xl bg-muted/60 p-4">
                <h3 className="mb-2 font-semibold">Análise literária da Lia</h3>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-6">{review}</pre>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "characters" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Personagens</h2>
              <p className="text-sm text-muted-foreground">
                Registre fichas e características importantes.
              </p>
            </div>
            <button
              onClick={addCharacter}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </button>
          </div>
          {data.characters.length === 0 && (
            <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
              Suas fichas de personagens aparecerão aqui.
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {data.characters.map((character) => (
              <article key={character.id} className="rounded-xl border border-border p-4">
                <div className="mb-3 flex gap-2">
                  <input
                    aria-label="Nome do personagem"
                    value={character.name}
                    onChange={(event) =>
                      setData((current) => ({
                        ...current,
                        characters: current.characters.map((item) =>
                          item.id === character.id ? { ...item, name: event.target.value } : item,
                        ),
                      }))
                    }
                    className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                  />
                  <button
                    aria-label="Excluir personagem"
                    onClick={() =>
                      setData((current) => ({
                        ...current,
                        characters: current.characters.filter((item) => item.id !== character.id),
                      }))
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <label className="mb-2 block text-xs text-muted-foreground">
                  IDADE DO PERSONAGEM
                </label>
                <input
                  type="number"
                  min="0"
                  value={character.age}
                  onChange={(event) =>
                    setData((current) => ({
                      ...current,
                      characters: current.characters.map((item) =>
                        item.id === character.id ? { ...item, age: event.target.value } : item,
                      ),
                    }))
                  }
                  className="mb-3 w-24 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
                <textarea
                  value={character.description}
                  onChange={(event) =>
                    setData((current) => ({
                      ...current,
                      characters: current.characters.map((item) =>
                        item.id === character.id
                          ? { ...item, description: event.target.value }
                          : item,
                      ),
                    }))
                  }
                  placeholder="Aparência, personalidade, história, relações..."
                  className="min-h-24 w-full resize-y rounded-lg bg-muted/50 p-3 text-sm outline-none"
                />
                <div className="mt-3 grid gap-3">
                  {([
                    ["personality", "Personalidade e características", "Traços, qualidades, defeitos, medos e hábitos..."],
                    ["backstory", "História e passado", "Origem, acontecimentos importantes e segredos..."],
                    ["goals", "Objetivos e motivações", "O que deseja, o que teme perder e por quê..."],
                    ["voice", "Voz e maneira de falar", "Vocabulário, ritmo, expressões e maneirismos..."],
                    ["relationships", "Relações com outros personagens", "Nome do outro personagem — tipo de relação — detalhes e evolução..."],
                  ] as const).map(([field, label, placeholder]) => (
                    <label key={field} className="grid gap-1 text-xs font-medium text-muted-foreground">
                      {label}
                      <textarea
                        value={character[field] ?? ""}
                        onChange={(event) => setData((current) => ({
                          ...current,
                          characters: current.characters.map((item) => item.id === character.id ? { ...item, [field]: event.target.value } : item),
                        }))}
                        placeholder={placeholder}
                        className="min-h-20 w-full resize-y rounded-lg bg-muted/50 p-3 text-sm font-normal text-foreground outline-none"
                      />
                    </label>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "relationships" && (
        <RelationshipMap characters={data.characters} />
      )}

      {tab === "world" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Universo da obra</h2>
              <p className="text-sm text-muted-foreground">
                Culturas, lugares, espécies, magia, organizações e regras.
              </p>
            </div>
            <button
              onClick={addWorldNote}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </button>
          </div>
          {data.world.length === 0 && (
            <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
              Adicione os elementos que formam o universo da sua história.
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {data.world.map((note) => (
              <article key={note.id} className="rounded-xl border border-border p-4">
                <div className="mb-3 flex gap-2">
                  <input
                    value={note.title}
                    onChange={(event) =>
                      setData((current) => ({
                        ...current,
                        world: current.world.map((item) =>
                          item.id === note.id ? { ...item, title: event.target.value } : item,
                        ),
                      }))
                    }
                    className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                  />
                  <button
                    aria-label="Excluir elemento"
                    onClick={() =>
                      setData((current) => ({
                        ...current,
                        world: current.world.filter((item) => item.id !== note.id),
                      }))
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  value={note.content}
                  onChange={(event) =>
                    setData((current) => ({
                      ...current,
                      world: current.world.map((item) =>
                        item.id === note.id ? { ...item, content: event.target.value } : item,
                      ),
                    }))
                  }
                  placeholder="Descreva este elemento..."
                  className="min-h-28 w-full resize-y rounded-lg bg-muted/50 p-3 text-sm outline-none"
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
              <p className="text-sm text-muted-foreground">
                Organize acontecimentos e suas consequências.
              </p>
            </div>
            <button
              onClick={addEvent}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </button>
          </div>
          {data.timeline.length === 0 && (
            <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
              Registre acontecimentos para acompanhar a ordem dos fatos.
            </p>
          )}
          <div className="grid gap-3">
            {data.timeline.map((event) => (
              <article
                key={event.id}
                className="grid gap-3 rounded-xl border border-border p-4 md:grid-cols-[150px_1fr_auto]"
              >
                <input
                  aria-label="Data ou período"
                  value={event.date}
                  onChange={(e) =>
                    setData((current) => ({
                      ...current,
                      timeline: current.timeline.map((item) =>
                        item.id === event.id ? { ...item, date: e.target.value } : item,
                      ),
                    }))
                  }
                  placeholder="Data/período"
                  className="h-10 rounded-lg bg-muted/50 px-3 text-sm outline-none"
                />
                <div className="grid gap-2">
                  <input
                    value={event.title}
                    onChange={(e) =>
                      setData((current) => ({
                        ...current,
                        timeline: current.timeline.map((item) =>
                          item.id === event.id ? { ...item, title: e.target.value } : item,
                        ),
                      }))
                    }
                    placeholder="Acontecimento"
                    className="bg-transparent font-semibold outline-none"
                  />
                  <textarea
                    value={event.description}
                    onChange={(e) =>
                      setData((current) => ({
                        ...current,
                        timeline: current.timeline.map((item) =>
                          item.id === event.id ? { ...item, description: e.target.value } : item,
                        ),
                      }))
                    }
                    placeholder="Personagens envolvidos, local e consequências..."
                    className="min-h-16 resize-y rounded-lg bg-muted/50 p-3 text-sm outline-none"
                  />
                </div>
                <button
                  aria-label="Excluir acontecimento"
                  onClick={() =>
                    setData((current) => ({
                      ...current,
                      timeline: current.timeline.filter((item) => item.id !== event.id),
                    }))
                  }
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      <p className="mt-5 text-xs text-muted-foreground">
        Esta primeira versão do Estúdio salva os dados neste navegador. A sincronização com a conta,
        o backup/exportação e a colaboração serão integrados em uma etapa posterior.
      </p>
    </main>
  );
}


function RelationshipMap({ characters }: { characters: Character[] }) {
  const width = 900;
  const height = 560;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(210, 90 + characters.length * 12);
  const nodes = characters.map((character, index) => {
    const angle = (2 * Math.PI * index) / Math.max(characters.length, 1) - Math.PI / 2;
    return { ...character, x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) };
  });
  const edges: { from: (typeof nodes)[number]; to: (typeof nodes)[number]; label: string }[] = [];
  for (const from of nodes) {
    const text = from.relationships ?? "";
    for (const to of nodes) {
      if (from.id === to.id || !to.name.trim()) continue;
      if (text.toLocaleLowerCase("pt-BR").includes(to.name.trim().toLocaleLowerCase("pt-BR"))) {
        const already = edges.some((edge) => edge.from.id === to.id && edge.to.id === from.id);
        if (!already) edges.push({ from, to, label: "relação registrada" });
      }
    }
  }
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <div className="mb-4">
        <h2 className="text-xl font-semibold">Mapa de relacionamentos</h2>
        <p className="text-sm text-muted-foreground">As conexões são identificadas quando o nome de outro personagem aparece no campo de relações da ficha.</p>
      </div>
      {characters.length === 0 ? (
        <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">Adicione personagens para montar o mapa.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-muted/30">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-auto min-w-[620px] w-full" role="img" aria-label="Mapa visual de relacionamentos entre personagens">
            {edges.map((edge) => <line key={`${edge.from.id}-${edge.to.id}`} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y} stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />)}
            {nodes.map((node) => (
              <g key={node.id}>
                <circle cx={node.x} cy={node.y} r="43" fill="hsl(var(--card))" stroke="hsl(var(--primary))" strokeWidth="2" />
                <text x={node.x} y={node.y + 5} textAnchor="middle" fontSize="12" fill="currentColor">{node.name.length > 13 ? `${node.name.slice(0, 12)}…` : node.name}</text>
              </g>
            ))}
          </svg>
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">{edges.length} conexão(ões) identificada(s). Para criar uma conexão, mencione o nome exato do outro personagem na ficha, em “Relações com outros personagens”.</p>
    </section>
  );
}
