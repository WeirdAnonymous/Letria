import { createFileRoute } from "@tanstack/react-router";
import { CreativeDesk } from "@/components/creative-desk";

export const Route = createFileRoute("/atelie")({
  validateSearch: (search: Record<string, unknown>): { draft?: string } => ({ ...(typeof search["draft"] === "string" ? { draft: search["draft"] } : {}) }),
  head: () => ({ meta: [
    { title: "Ateliê criativo — Letria" },
    { name: "description", content: "Experimente personagens, cenas e universos sem alterar o cânone da sua obra." },
    { property: "og:title", content: "Ateliê criativo — Letria" },
    { property: "og:description", content: "Um espaço livre para ideias e possibilidades, com versões e destinos sob seu controle." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Atelier,
});

function Atelier() {
  const { draft } = Route.useSearch();
  return <CreativeDesk mode="atelier" {...(draft ? { requestedDraft: draft } : {})} />;
}