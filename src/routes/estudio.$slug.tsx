import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "./estudio";

export const Route = createFileRoute("/estudio/$slug")({
  component: StudioBySlug,
});

function StudioBySlug() {
  const { slug } = Route.useParams();
  return <Studio initialSlug={slug} />;
}
