import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { MODES, TOOLS } from "@/lib/letria-prompts";
import { streamLetria } from "@/lib/letria-ai.server";

const modeIds = Object.keys(MODES) as [keyof typeof MODES, ...(keyof typeof MODES)[]];
const toolIds = Object.keys(TOOLS) as [keyof typeof TOOLS, ...(keyof typeof TOOLS)[]];
const schema = z.union([
  z.object({ mode: z.enum(modeIds), messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(200000) })).min(1).max(400) }),
  z.object({ tool: z.enum(toolIds), text: z.string().min(1).max(300000), instructions: z.string().max(20000) }),
]);

export const Route = createFileRoute("/api/letria")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Pedido inválido", { status: 400 });
        const body = await streamLetria(parsed.data);
        return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      },
    },
  },
});
