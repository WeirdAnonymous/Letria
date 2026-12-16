import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookHeart,
  BookOpen,
  Check,
  Clock3,
  FilePenLine,
  Library,
  Network,
  PenLine,
  ShieldCheck,
  Sparkles,
  Users,
  WandSparkles,
} from "lucide-react";
import lia from "@/assets/lia.jpg";
import { LiaAvatar } from "@/components/site-chrome";
import { RecentWorks } from "@/components/recent-works";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Letria — Toda ideia merece ganhar vida" },
      {
        name: "description",
        content: "Escreva histórias, livros e textos com a ajuda da Lia, a bibliotecária de IA do Letria.",
      },
      { property: "og:title", content: "Letria — Toda ideia merece ganhar vida" },
      { property: "og:description", content: "Um espaço para imaginar, escrever e desenvolver suas ideias." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const stories = ["Romance", "Fantasia", "Ficção científica", "Suspense", "Terror", "Mistério", "Drama", "Aventura"];
const writing = ["Redações", "Artigos", "E-mails", "Propostas", "Discursos", "Roteiros", "Resumos", "Traduções"];

function Index() {
  return (
    <main className="overflow-hidden">
      <RecentWorks />
      <section className="relative isolate bg-gradient-soft">
        <div className="pointer-events-none absolute -right-28 top-16 -z-10 h-80 w-80 rounded-full border border-primary/10" />
        <div className="pointer-events-none absolute -right-12 top-32 -z-10 h-64 w-64 rounded-full border border-primary/10" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 md:grid-cols-[1.08fr_.92fr] md:gap-8 md:pb-28 md:pt-20">
          <div className="relative z-10">
            <div className="editorial-eyebrow mb-6">
              <Sparkles className="h-4 w-4" /> Um universo de possibilidades para escrever
            </div>
            <h1 className="max-w-2xl text-[2.85rem] font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.35rem]">
              Toda ideia merece <span className="bg-gradient-primary bg-clip-text italic text-transparent">ganhar vida.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
              Do primeiro pensamento ao projeto completo. Crie histórias, desenvolva personagens,
              organize suas ideias e aperfeiçoe qualquer texto com a ajuda da Lia.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/assistente" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-primary px-6 text-sm font-bold text-primary-foreground shadow-elegant transition hover:-translate-y-0.5">
                Começar com a Lia <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/estudio" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card/80 px-6 text-sm font-semibold transition hover:border-primary/40 hover:bg-card">
                Conhecer o Estúdio <PenLine className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Você continua sendo o autor</span>
              <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Ideias organizadas em um só lugar</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[31rem]">
            <div className="absolute -inset-5 rounded-[2.5rem] bg-gradient-to-br from-secondary via-transparent to-accent opacity-80 blur-xl" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/50 bg-card p-2 shadow-elegant dark:border-white/10">
              <img src={lia} alt="Lia, a bibliotecária do Letria" fetchPriority="high" width={1145} height={1374} className="aspect-[1.05/1.1] w-full rounded-[1.55rem] object-cover object-top sm:aspect-[1.05/1.08]" />
              <div className="absolute bottom-6 left-6 right-6 rounded-2xl border border-white/50 bg-card/95 p-4 shadow-lg backdrop-blur-md dark:border-white/10">
                <div className="flex items-center gap-3">
                  <LiaAvatar className="h-11 w-11" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold">Lia <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /><span className="text-[11px] font-medium text-muted-foreground">Sua parceira de escrita</span></div>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">“Toda grande história começa com uma ideia. Vamos descobrir a tua?”</p>
                  </div>
                  <Sparkles className="hidden h-5 w-5 shrink-0 text-primary sm:block" />
                </div>
              </div>
            </div>
            <div className="absolute -left-5 top-12 hidden items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold shadow-lg sm:flex">
              <BookHeart className="h-5 w-5 text-primary" /> Um lugar para criar
            </div>
            <div className="absolute -right-4 top-1/3 hidden items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold shadow-lg sm:flex">
              <WandSparkles className="h-5 w-5 text-primary" /> Ideias em movimento
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="editorial-eyebrow justify-center">Um espaço, muitos caminhos</p>
          <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">O que você quer criar hoje?</h2>
          <p className="mt-3 text-muted-foreground">Comece pelo tipo de escrita que combina com a sua ideia. Você pode mudar de caminho quando quiser.</p>
        </div>
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <Link to="/estudio" className="group surface-card relative overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:shadow-elegant sm:p-8">
            <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-secondary/70 transition-transform duration-500 group-hover:scale-125" />
            <div className="relative">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><BookOpen className="h-6 w-6" /></div>
              <div className="mt-6 flex items-start justify-between gap-3">
                <div><span className="text-xs font-bold uppercase tracking-[.16em] text-primary">Letria Stories</span><h3 className="mt-2 text-2xl font-semibold">Construa mundos e histórias</h3></div>
                <ArrowRight className="mt-2 h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
              </div>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">Desenvolva personagens, cenários, capítulos e narrativas. Organize cada detalhe para manter sua história coerente.</p>
              <div className="mt-6 flex flex-wrap gap-2">{stories.map((tag) => <span key={tag} className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">{tag}</span>)}</div>
            </div>
          </Link>
          <Link to="/ferramentas" className="group surface-card relative overflow-hidden p-6 transition duration-300 hover:-translate-y-1 hover:shadow-elegant sm:p-8">
            <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-accent/70 transition-transform duration-500 group-hover:scale-125" />
            <div className="relative">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><FilePenLine className="h-6 w-6" /></div>
              <div className="mt-6 flex items-start justify-between gap-3">
                <div><span className="text-xs font-bold uppercase tracking-[.16em] text-primary">Letria Write</span><h3 className="mt-2 text-2xl font-semibold">Dê forma a qualquer texto</h3></div>
                <ArrowRight className="mt-2 h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
              </div>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">Escreva, revise, resuma, traduza e reorganize textos para diferentes situações, objetivos e públicos.</p>
              <div className="mt-6 flex flex-wrap gap-2">{writing.map((tag) => <span key={tag} className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">{tag}</span>)}</div>
            </div>
          </Link>
        </div>
      </section>

      <section className="border-y border-border/70 bg-muted/45">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[.8fr_1.2fr] md:items-center md:py-20">
          <div>
            <p className="editorial-eyebrow">Seu processo criativo</p>
            <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">Da ideia solta a um projeto organizado.</h2>
            <p className="mt-4 leading-7 text-muted-foreground">O Letria reúne criação, revisão e organização para que você possa se concentrar no que realmente importa: desenvolver suas ideias.</p>
            <Link to="/assistente" className="soft-link mt-6">Explore com a Lia <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [Sparkles, "Seis modos de IA", "Uma assistente, diferentes formas de ajudar."],
              [Users, "Personagens e universos", "Informações importantes sempre por perto."],
              [Clock3, "Continuidade", "Organize acontecimentos e decisões da história."],
              [Network, "Memória de projeto", "Retome o trabalho sem recomeçar do zero."],
              [WandSparkles, "Ferramentas de escrita", "Revise, expanda, resuma e transforme textos."],
              [ShieldCheck, "Autoria preservada", "Você decide o que entra na sua obra."],
            ].map(([Icon, title, description]) => {
              const I = Icon as typeof Sparkles;
              return <div key={title as string} className="flex gap-3 rounded-2xl border border-border/70 bg-card/80 p-4 sm:p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground"><I className="h-5 w-5" /></span>
                <div><h3 className="font-semibold">{title as string}</h3><p className="mt-1 text-sm leading-5 text-muted-foreground">{description as string}</p></div>
              </div>;
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
        <div className="surface-card grid gap-6 overflow-hidden p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-center md:p-10">
          <div>
            <p className="editorial-eyebrow"><Library className="h-4 w-4" /> Seu próximo capítulo começa aqui</p>
            <h2 className="mt-3 text-3xl font-semibold">Uma ideia não precisa estar pronta para começar.</h2>
            <p className="mt-3 max-w-2xl leading-7 text-muted-foreground">Traga um rascunho, uma cena, uma pergunta ou apenas uma vontade de escrever. A Lia ajuda você a encontrar o próximo passo.</p>
          </div>
          <Link to="/assistente" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition hover:brightness-110">Começar agora <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      <footer className="border-t border-border/70 bg-muted/35">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/letria-logo.png" alt="" width={36} height={36} className="h-9 w-9 object-contain" />
            <span className="font-serif text-base font-semibold text-foreground">Letria.</span>
            <span>· Toda ideia merece ganhar vida.</span>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2"><Link to="/planos" className="hover:text-foreground">Planos</Link><Link to="/ferramentas" className="hover:text-foreground">Ferramentas</Link><Link to="/assistente" className="hover:text-foreground">Falar com a Lia</Link></div>
        </div>
      </footer>
    </main>
  );
}
