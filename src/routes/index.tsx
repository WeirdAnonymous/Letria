import { createFileRoute, redirect } from "@tanstack/react-router";

// A entrada principal do Letria agora abre o painel de trabalho da pessoa autora.
// A antiga página institucional deixa de ocupar o lugar da experiência inicial.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/inicio" });
  },
});
