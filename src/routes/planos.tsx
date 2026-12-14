import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowRight, Check, Coins, Gem, HardDrive, Sparkles } from "lucide-react";
import { PLANS, type PlanId } from "@/lib/plans";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos — Letria" },
      {
        name: "description",
        content: "Conheça os planos, créditos Lia, armazenamento e regras comerciais do Letria.",
      },
    ],
  }),
  component: PlansPage,
});

const planOrder: PlanId[] = ["livre", "essencial", "criador", "studio"];

const descriptions: Record<PlanId, string> = {
  livre: "Gratuito e útil de verdade para conhecer o Letria e começar a escrever sem compromisso.",
  essencial: "Para quem escreve com frequência e quer memória por obra, fichas completas e histórico.",
  criador: "Para autores que usam o Letria como espaço principal, com banco narrativo, mapas e EPUB.",
  studio: "Para projetos extensos e colaboração; desenhado agora e ativado quando a base estiver pronta.",
};

function formatBrl(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function PlansPage() {
  const [annual, setAnnual] = useState(false);

  return (
    <main className="min-h-[calc(100vh-4.5rem)] bg-gradient-soft">
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 md:pb-24 md:pt-16">
        <div className="mx-auto max-w-2xl text-center">
          <span className="editorial-eyebrow justify-center">
            <Gem className="h-4 w-4" /> Planos e Créditos Lia
          </span>
          <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">Mais espaço para suas ideias.</h1>
          <p className="mt-4 leading-7 text-muted-foreground">
            Limites sugeridos por nível de uso, capacidade da Lia, armazenamento e organização — sem
            cobrança ativa antes de validar toda a infraestrutura.
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-border bg-card p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`rounded-full px-4 py-1.5 transition ${
                !annual ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`rounded-full px-4 py-1.5 transition ${
                annual ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Anual (~15% a 17% de desconto)
            </button>
          </div>
        </div>

        <div className="mx-auto mt-10 grid max-w-6xl gap-5 md:grid-cols-2 xl:grid-cols-4">
          {planOrder.map((id) => {
            const plan = PLANS[id];
            const highlighted = id === "criador";
            const price = annual ? plan.annualEquivalentBrl : plan.monthlyPriceBrl;
            return (
              <article
                key={id}
                className={`relative flex flex-col rounded-[1.5rem] border bg-card p-6 shadow-sm ${
                  highlighted
                    ? "border-primary/60 shadow-elegant xl:-translate-y-2"
                    : "border-border"
                }`}
              >
                {highlighted && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">
                    Recomendado
                  </span>
                )}
                {id === "studio" && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
                    Em preparação
                  </span>
                )}

                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-semibold">{plan.label}</h2>
                  {id === "livre" ? (
                    <Sparkles className="h-5 w-5 text-primary shrink-0" />
                  ) : (
                    <Gem className="h-5 w-5 text-primary shrink-0" />
                  )}
                </div>

                <p className="mt-2 min-h-[3.5rem] text-sm leading-6 text-muted-foreground">
                  {descriptions[id]}
                </p>

                <div className="mt-5 border-y border-border py-4">
                  <p className="text-3xl font-semibold">
                    {price === 0 ? "R$ 0" : formatBrl(price)}
                    {price > 0 && (
                      <span className="text-sm font-medium text-muted-foreground">/mês</span>
                    )}
                  </p>
                  {annual && price > 0 && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Cobrança anual à vista (mensal ref.: {formatBrl(plan.monthlyPriceBrl)})
                    </p>
                  )}
                  <div className="mt-3 grid gap-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Coins className="h-3.5 w-3.5 text-primary" />
                      {plan.monthlyCredits.toLocaleString("pt-BR")} Créditos Lia/mês
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <HardDrive className="h-3.5 w-3.5 text-primary" />
                      {plan.storageGb} GB ·{" "}
                      {plan.maxWorks === null
                        ? "Projetos sem limite prático"
                        : `Até ${plan.maxWorks} ${plan.maxWorks === 1 ? "obra ativa" : "obras ativas"}`}
                    </span>
                  </div>
                </div>

                <ul className="my-5 grid flex-1 gap-2.5 text-sm">
                  <Feature enabled={true}>Stories e Write</Feature>
                  <Feature enabled={plan.docxPdfExport}>Exportação DOCX e PDF</Feature>
                  <Feature enabled={plan.epubExport}>Exportação EPUB</Feature>
                  <Feature enabled={plan.knowledgeMap}>Mapas e cronologia completos</Feature>
                  <Feature enabled={plan.cloudHistory}>Histórico e backup ampliado</Feature>
                  <Feature enabled={plan.collaboration}>Colaboração (Studio)</Feature>
                </ul>

                <div className="rounded-xl bg-muted/70 p-3 text-xs leading-5 text-muted-foreground">
                  {plan.plannedOnly
                    ? "Planejado para etapa avançada após validar memória narrativa, análise extensa e infraestrutura."
                    : "Proposta de limites do produto. Cobrança e assinaturas ainda não estão ativas."}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mx-auto mt-8 flex max-w-4xl flex-col items-center gap-3 rounded-2xl border border-border bg-card/85 p-5 text-center sm:flex-row sm:text-left">
          <div className="flex-1">
            <p className="font-semibold">Compromisso com os seus textos</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Você nunca perde acesso aos próprios textos por cancelar ou reduzir plano, e dados
              salvos apenas neste aparelho continuam identificados como locais até a sincronização na
              nuvem estar concluída.
            </p>
          </div>
          <Link
            to="/assistente"
            className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-primary"
          >
            Conversar com a Lia <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}

function Feature({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return (
    <li
      className={`flex items-center gap-2 ${
        enabled ? "text-foreground" : "text-muted-foreground/55"
      }`}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
          enabled
            ? "bg-secondary text-secondary-foreground"
            : "bg-muted text-muted-foreground/50"
        }`}
      >
        {enabled ? <Check className="h-3 w-3" /> : <span className="h-px w-2.5 bg-current" />}
      </span>
      {children}
    </li>
  );
}
