import { useMemo } from "react";
import { diffLines, diffStats } from "@/lib/text-diff";

export function TextComparison({ before, after }: { before: string; after: string }) {
  const lines = useMemo(() => diffLines(before, after), [before, after]);
  const stats = diffStats(lines);
  return <div className="mt-3 min-w-0">
    <p className="mb-2 text-xs text-muted-foreground">{stats.added} linhas adicionadas · {stats.removed} linhas removidas</p>
    <div className="max-h-80 overflow-y-auto rounded-lg border border-border p-3 font-mono text-xs leading-6">
      {lines.map((line, index) => <div key={index} className={`whitespace-pre-wrap break-words ${line.type === "add" ? "bg-secondary text-secondary-foreground" : line.type === "del" ? "bg-destructive/10 text-destructive" : "text-muted-foreground"}`}><span aria-label={line.type === "add" ? "Adicionada" : line.type === "del" ? "Removida" : "Sem alteração"}>{line.type === "add" ? "+ " : line.type === "del" ? "− " : "  "}</span>{line.text || " "}</div>)}
    </div>
  </div>;
}