import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Clock3,
  Download,
  Globe2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { downloadDocx, studioToDocxSections } from "@/lib/export-docx";
import {
  createId,
  hydrateLocalData,
  readProjects,
  readStudio,
  writeProjects,
  writeStudio,
} from "@/lib/local-data";
import {
  countStudioWords,
  studioToMemoryPatch,
  type StudioCharacter,
  type StudioData,
} from "@/lib/studio-data";
import { diffLines, diffStats } from "@/lib/text-diff";
import { LetriaClientError, streamLetria } from "@/lib/stream-letria";

type Tab = "manuscript" | "characters" | "world" | "timeline";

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

function patchCharacter(
  list: StudioCharacter[],
  id: string,
  patch: Partial<StudioCharacter>,
): StudioCharacter[] {
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

function Studio() {
  const [data, setData] = useState<StudioData | null>(null);
  const [activeChapterId, setActiveChapterId] = useState("");
  const [tab, setTab] = useState<Tab>("manuscript");
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState("");
  const [review, setReview] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [compareChapterId, setCompareChapterId] = useState("");

  const activeChapter =
    data?.chapters.find((chapter) => chapter.id === activeChapterId) ?? data?.chapters[0];
  const words = useMemo(() => (data ? countStudioWords(data) : 0), [data]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await hydrateLocalData();
      if (cancelled) return;
      const studio = readStudio();
      setData(studio);
      setActiveChapterId(studio.chapters[0]?.id ?? "");
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !data) return;
    writeStudio(data);
  }, [data, hydrated]);

  function updateChapter(patch: { title?: string; content?: string }) {
    if (!activeChapter || !data) return;
    setData({
      ...data,
      chapters: data.chapters.map((chapter) =>
        chapter.id === activeChapter.id ? { ...chapter, ...patch } : chapter,
      ),
    });
  }

  function addChapter() {
    if (!data) return;
    const chapter = {
      id: createId(),
      title: `Capítulo ${data.chapters.length + 1}`,
      content: "",
    };
    setData({ ...data, chapters: [...data.chapters, chapter] });
    setActiveChapterId(chapter.id);
    setTab("manuscript");
  }

  function addCharacter() {
    if (!data) return;
    setData({
      ...data,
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
    setData({
      ...data,
      world: [
        ...data.world,
        { id: createId(), title: "Novo elemento do universo", content: "" },
      ],
    });
  }

  function addEvent() {
    if (!data) return;
    setData({
      ...data,
      timeline: [
        ...data.timeline,
        { id: createId(), date: "", title: "Novo acontecimento", description: "" },
      ],
    });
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

  function exportDocx() {
    if (!data) return;
    downloadDocx(
      data.title || "obra-letria",
      data.title || "Obra",
      studioToDocxSections(data),
    );
    setNotice("DOCX baixado. Capítulos e fichas de personagens incluídos.");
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
      setNotice("Nenhum projeto no Assistente. Abra o Assistente, crie um projeto e tente de novo.");
      return;
    }
    const sorted = [...projects].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
    const target = sorted[0]!;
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
    setNotice(`Enviado ao projeto “${target.title}”: ${fields}.`);
  }

  const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
    { id: "manuscript", label: "Manuscrito", icon: BookOpen },
    { id: "characters", label: "Personagens", icon: Users },
    { id: "world", label: "Universo", icon: Globe2 },
    { id: "timeline", label: "Cronologia", icon: Clock3 },
  ];

  if (!data) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-muted-foreground">
        Carregando Estúdio…
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">LETRIA · ESTÚDIO</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Seu espaço de criação</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manuscrito, banco de personagens, universo e cronologia — salvos neste aparelho e na
            conta (quando estiver logada).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <span className="font-semibold">{words.toLocaleString("pt-BR")}</span>
            <span className="text-muted-foreground">
              {" "}
              {words === 1 ? "palavra" : "palavras"} · {data.chapters.length}{" "}
              {data.chapters.length === 1 ? "capítulo" : "capítulos"}
            </span>
          </div>
          <button
            type="button"
            onClick={exportDocx}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            <Download className="h-4 w-4" /> Exportar DOCX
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
            onChange={(event) => setData({ ...data, title: event.target.value })}
            className="w-full bg-transparent text-xl font-semibold outline-none"
            placeholder="Dê um nome à sua história"
          />
        </label>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Save className="h-4 w-4" /> Salvamento automático · nuvem com login
        </div>
      </div>

      {notice && (
        <p className="mb-4 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">{notice}</p>
      )}

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Áreas do estúdio">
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
      </div>

      {tab === "manuscript" && (
        <div className="grid gap-4 lg:grid-cols-[230px_1fr]">
          <aside className="rounded-2xl border border-border bg-card p-3">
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
                <button
                  key={chapter.id}
                  type="button"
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
                type="button"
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
            <div className="mt-5 rounded-xl border border-border p-4">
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
            </div>
          </section>
        </div>
      )}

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
                      setData({
                        ...data,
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
                      setData({
                        ...data,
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
                        setData({
                          ...data,
                          characters: patchCharacter(data.characters, character.id, {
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
                        setData({
                          ...data,
                          characters: patchCharacter(data.characters, character.id, {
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
                        setData({
                          ...data,
                          characters: patchCharacter(data.characters, character.id, {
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
                        setData({
                          ...data,
                          characters: patchCharacter(data.characters, character.id, {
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
                        setData({
                          ...data,
                          characters: patchCharacter(data.characters, character.id, {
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
                        setData({
                          ...data,
                          characters: patchCharacter(data.characters, character.id, {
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
                        setData({
                          ...data,
                          characters: patchCharacter(data.characters, character.id, {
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
                      setData({
                        ...data,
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
                      setData({
                        ...data,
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
                    setData({
                      ...data,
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
                      setData({
                        ...data,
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
                      setData({
                        ...data,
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
                      setData({
                        ...data,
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
                    setData({
                      ...data,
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
    </main>
  );
}
