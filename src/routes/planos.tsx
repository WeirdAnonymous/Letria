import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowRight, Check, Gem, Infinity, Sparkles } from "lucide-react";
import { PLANS } from "@/lib/plans";

export const Route = createFileRoute("/planos")({
  head: () => ({ meta: [{ property: "og:title", content: "Planos — Letria" }, { property: "og:description", content: "Conheça as modalidades atualmente configuradas do Letria." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Planos — Letria" }, { name: "description", content: "Conheça os planos configurados do Letria." }] }),
  component: PlansPage,
});

const planOrder = ["free", "plus", "pro"] as const;
const descriptions = {
  free: "Para conhecer o Letria e começar a transformar ideias em textos.",
  plus: "Para quem escreve com frequência e desenvolve vários projetos.",
  pro: "Para quem trabalha com muitos projetos e utiliza a IA intensivamente.",
};

function PlansPage() {
  return (
    <main className="min-h-[calc(100vh-4.5rem)] bg-gradient-soft">
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 md:pb-24 md:pt-16">
        <div className="mx-auto max-w-2xl text-center">
          <span className="editorial-eyebrow justify-center"><Gem className="h-4 w-4" /> Planos do Letria</span>
          <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">Mais espaço para suas ideias.</h1>
          <p className="mt-4 leading-7 text-muted-foreground">Conheça os limites e recursos atualmente configurados para cada modalidade.</p>
        </div>
        <div className="mx-auto mt-10 grid max-w-5xl gap-5 lg:grid-cols-3">
          {planOrder.map((id) => {
            const plan = PLANS[id];
            const highlighted = id === "plus";
            return <article key={id} className={`relative flex flex-col rounded-[1.5rem] border bg-card p-6 shadow-sm ${highlighted ? "border-primary/60 shadow-elegant lg:-translate-y-2" : "border-border"}`}>
              {highlighted && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">Mais recursos</span>}
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold">{plan.label}</h2>
                {id === "free" ? <Sparkles className="h-5 w-5 text-primary" /> : <Gem className="h-5 w-5 text-primary" />}
              </div>
              <p className="mt-2 min-h-[3rem] text-sm leading-6 text-muted-foreground">{descriptions[id]}</p>
              <div className="mt-6 border-y border-border py-5">
                <p className="text-3xl font-semibold">{plan.dailyRequests.toLocaleString("pt-BR")} <span className="text-sm font-medium text-muted-foreground">pedidos/dia</span></p>
                <p className="mt-1 text-sm text-muted-foreground">Até {plan.maxWorks} {plan.maxWorks === 1 ? "obra" : "obras"}</p>
              </div>
              <ul className="my-6 grid flex-1 gap-3 text-sm">
                <Feature enabled={plan.epubExport}>Exportação EPUB</Feature>
                <Feature enabled={plan.dualAi}>IA dupla</Feature>
                <Feature enabled={plan.knowledgeMap}>Mapa de conhecimento</Feature>
                <Feature enabled={plan.cloudHistory}>Histórico na nuvem</Feature>
              </ul>
              <div className="rounded-xl bg-muted/70 p-3 text-xs leading-5 text-muted-foreground">Modalidade configurada no projeto. Valores e contratação ainda não estão disponíveis.</div>
            </article>;
          })}
        </div>
        <div className="mx-auto mt-8 flex max-w-3xl flex-col items-center gap-3 rounded-2xl border border-border bg-card/80 p-5 text-center sm:flex-row sm:text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground"><Infinity className="h-5 w-5" /></span>
          <div className="flex-1"><p className="font-semibold">Os planos ainda estão em fase de configuração</p><p className="mt-1 text-sm text-muted-foreground">Esta página apresenta os limites definidos no código. Não há cobrança, compra ou alteração de assinatura por aqui neste momento.</p></div>
          <Link to="/assistente" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-primary">Conhecer a Lia <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </main>
  );
}

function Feature({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <li className={`flex items-center gap-2 ${enabled ? "text-foreground" : "text-muted-foreground/55"}`}>
    <span className={`flex h-5 w-5 items-center justify-center rounded-full ${enabled ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground/50"}`}>
      {enabled ? <Check className="h-3 w-3" /> : <span className="h-px w-2.5 bg-current" />}
    </span>{children}
  </li>;
}
