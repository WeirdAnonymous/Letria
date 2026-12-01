import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  PenLine,
  Sparkles,
  Users,
  Clock,
  Network,
  ShieldCheck,
  Feather,
} from "lucide-react";
import lia from "@/assets/lia.jpg";
import { LiaAvatar } from "@/components/site-chrome";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Letria — Toda ideia merece ganhar vida" },
      {
        name: "description",
        content:
          "Escreva histórias, livros e textos com a ajuda da Lia, a bibliotecária de IA do Letria.",
      },
      { property: "og:title", content: "Letria — Toda ideia merece ganhar vida" },
      { property: "og:description", content: "Plataforma de IA para escrita e criação literária." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const stories = [
  "Romance",
  "Fantasia",
  "Ficção científica",
  "Suspense",
  "Terror",
  "Mistério",
  "Drama",
  "Comédia",
  "Aventura",
  "Fanfiction",
];
const write = [
  "Redações",
  "Trabalhos acadêmicos",
  "Artigos",
  "E-mails",
  "Propostas",
  "Discursos",
  "Roteiros",
  "Legendas",
  "Resumos",
  "Traduções",
];

function Index() {
  return (
    <main>
      <section className="bg-gradient-soft">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
              <Sparkles className="h-3.5 w-3.5" /> IA para escrita e criação literária
            </p>
            <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              Toda ideia merece{" "}
              <em className="bg-gradient-primary bg-clip-text text-transparent">ganhar vida.</em>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted-foreground">
              Do primeiro rascunho ao livro completo. Converse com a Lia, desenvolva histórias e
              personagens, e aperfeiçoe qualquer texto — você continua sendo o autor.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/assistente"
                className="rounded-full bg-gradient-primary px-6 py-3 font-medium text-primary-foreground shadow-elegant transition-transform hover:-translate-y-0.5"
              >
                Começar com a Lia
              </Link>
              <Link
                to="/estudio"
                className="rounded-full border border-border bg-card px-6 py-3 font-medium transition-colors hover:bg-accent"
              >
                Abrir Estúdio
              </Link>
              <Link
                to="/ferramentas"
                className="rounded-full border border-border bg-card px-6 py-3 font-medium transition-colors hover:bg-accent"
              >
                Ferramentas
              </Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-sm">
            <img
              src={lia}
              alt="Lia, a bibliotecária do Letria"
              fetchPriority="high"
              width={1145}
              height={1374}
              className="aspect-[1145/1374] w-full rounded-[2rem] object-cover shadow-elegant"
            />
            <div className="absolute -bottom-6 -left-4 max-w-[260px] rounded-2xl bg-card p-4 text-sm shadow-elegant ring-1 ring-border md:-left-12">
              <div className="mb-1 flex items-center gap-2 font-medium">
                <LiaAvatar className="h-7 w-7" /> Lia
              </div>
              Olá! Que bom ter você por aqui. Já tem alguma ideia em mente ou vamos descobrir
              juntos?
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-center text-3xl font-semibold md:text-4xl">
          Dois setores, um só lugar para escrever
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {[
            {
              icon: BookOpen,
              title: "Letria Stories",
              text: "Criação literária: histórias, personagens, universos, capítulos e séries.",
              tags: stories,
            },
            {
              icon: PenLine,
              title: "Letria Write",
              text: "Escrita em geral: do trabalho escolar à proposta comercial.",
              tags: write,
            },
          ].map((s) => (
            <div key={s.title} className="rounded-3xl border border-border bg-card p-8">
              <s.icon className="h-8 w-8 text-primary" />
              <h3 className="mt-4 text-2xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-muted-foreground">{s.text}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {s.tags.map((t) => (
                  <span key={t} className="rounded-full bg-muted px-3 py-1 text-xs">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="text-3xl font-semibold md:text-4xl">Como funciona</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              ["Comece", "Escolha uma história, um documento ou uma ferramenta."],
              ["Explique", "Conte sua ideia, mesmo que ainda seja só uma faísca."],
              ["Crie com a IA", "A Lia sugere, escreve, revisa e desenvolve com você."],
              ["Continue", "Organize no estúdio e retome de onde parou."],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-2xl bg-card p-6 ring-1 ring-border">
                <span className="font-serif text-3xl text-primary">{i + 1}</span>
                <h3 className="mt-2 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-3xl font-semibold md:text-4xl">Feito para quem escreve</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [
              Feather,
              "Seis modos de IA",
              "Escritor, editor, criativo, roteirista, planejador e assistente.",
            ],
            [Users, "Personagens e universos", "Fichas, regras do mundo e relações sempre à mão."],
            [Clock, "Linha do tempo", "Acontecimentos em ordem, sem contradições."],
            [Network, "Memória por projeto", "A IA lembra do que foi decidido, sem você repetir."],
            [
              Sparkles,
              "15 ferramentas universais",
              "Melhorar, resumir, traduzir, expandir e muito mais.",
            ],
            [ShieldCheck, "Privado por padrão", "Você é o autor. Nada muda sem sua autorização."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Feather;
            return (
              <div key={t as string} className="rounded-2xl border border-border p-6">
                <I className="h-6 w-6 text-primary" />
                <h3 className="mt-3 text-lg font-semibold">{t as string}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        Letria · Toda ideia merece ganhar vida.
      </footer>
    </main>
  );
}
