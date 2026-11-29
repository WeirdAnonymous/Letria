import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, useEffect } from "react";
import { Send } from "lucide-react";
import { MODES, type ModeId } from "@/lib/letria-prompts";
import { streamLetria } from "@/lib/stream-letria";
import { LiaAvatar } from "@/components/site-chrome";

export const Route = createFileRoute("/assistente")({
  head: () => ({
    meta: [
      { title: "Assistente — Letria" },
      { name: "description", content: "Converse com a Lia e desenvolva suas ideias, histórias e textos." },
      { property: "og:title", content: "Assistente — Letria" },
      { property: "og:description", content: "Converse com a Lia, a bibliotecária de IA do Letria." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Assistente,
});

type Msg = { role: "user" | "assistant"; content: string };
const WELCOME: Msg = { role: "assistant", content: "Olá! Seja muito bem-vindo ao Letria! Que bom ter você por aqui. Já tem alguma ideia em mente ou gostaria de descobrir o que podemos criar juntos?" };
const starters = ["Quero começar a escrever um livro, mas não sei por onde começar.", "Me ajude a criar um personagem misterioso.", "Preciso escrever um e-mail profissional.", "Me dê ideias para um conto de terror."];

function Assistente() {
  const [mode, setMode] = useState<ModeId>("assistente");
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const history: Msg[] = [...msgs.slice(1), { role: "user", content: t }];
    setMsgs([...msgs, { role: "user", content: t }, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    try {
      await streamLetria({ mode, messages: history.slice(-30) }, (c) =>
        setMsgs((m) => { const n = [...m]; const last = n[n.length - 1]!; n[n.length - 1] = { ...last, content: last.content + c }; return n; }),
      );
    } catch {
      setMsgs((m) => { const n = [...m]; n[n.length - 1] = { role: "assistant", content: "Ops, não consegui responder agora. Pode tentar de novo?" }; return n; });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex h-[calc(100dvh-4rem)] max-w-3xl flex-col px-4">
      <div className="flex gap-2 overflow-x-auto py-4">
        {(Object.keys(MODES) as ModeId[]).map((id) => (
          <button key={id} title={MODES[id].hint} onClick={() => setMode(id)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${mode === id ? "bg-gradient-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
            Modo {MODES[id].label.toLowerCase()}
          </button>
        ))}
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto pb-6">
        {msgs.map((m, i) => m.role === "assistant" ? (
          <div key={i} className="flex gap-3">
            <LiaAvatar />
            <div className="min-w-0 whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-card px-4 py-3 leading-relaxed ring-1 ring-border">
              {m.content || <span className="animate-pulse text-muted-foreground">Lia está escrevendo…</span>}
            </div>
          </div>
        ) : (
          <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-secondary px-4 py-3 text-secondary-foreground">{m.content}</div>
        ))}
        {msgs.length === 1 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {starters.map((s) => (
              <button key={s} onClick={() => send(s)} className="rounded-xl border border-border p-3 text-left text-sm transition-colors hover:bg-accent">{s}</button>
            ))}
          </div>
        )}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="mb-24 flex items-end gap-2 rounded-2xl bg-card p-2 shadow-elegant ring-1 ring-border sm:mb-6">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={2} aria-label="Mensagem para a Lia"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
          placeholder="Conte sua ideia para a Lia…" className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 outline-hidden" />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Enviar" className="rounded-xl bg-gradient-primary p-3 text-primary-foreground disabled:opacity-50">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </main>
  );
}
