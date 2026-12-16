import { createFileRoute } from "@tanstack/react-router";
import { CreativeDesk } from "@/components/creative-desk";

export const Route = createFileRoute("/write")({
  validateSearch: (search: Record<string, unknown>): { draft?: string } => ({ ...(typeof search["draft"] === "string" ? { draft: search["draft"] } : {}) }),
  head: () => ({ meta: [
    { title: "Write — Escrita profissional e acadêmica | Letria" },
    { name: "description", content: "Prepare documentos, e-mails, relatórios, propostas e roteiros com modelos e exportação." },
    { property: "og:title", content: "Letria Write — Documentos e modelos" },
    { property: "og:description", content: "Escreva, guarde versões, revise e exporte seus documentos sem perder o original." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Write,
});

function Write() {
  const { draft } = Route.useSearch();
  return <CreativeDesk mode="write" {...(draft ? { requestedDraft: draft } : {})} />;
}