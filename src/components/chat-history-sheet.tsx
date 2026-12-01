import { useMemo, useRef, useState } from "react";
import {
  Download,
  FileUp,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import type { WritingProject } from "@/lib/local-data";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type Props = {
  projects: WritingProject[];
  activeId: string;
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onTogglePinned: (id: string) => void;
  onDelete: (id: string) => void;
  onExportText: (project: WritingProject) => void;
  onBackup: () => void;
  onImportBackup: (file: File) => void;
};

export function ChatHistorySheet({
  projects,
  activeId,
  open,
  busy,
  onOpenChange,
  onNew,
  onSelect,
  onRename,
  onTogglePinned,
  onDelete,
  onExportText,
  onBackup,
  onImportBackup,
}: Props) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingTitle, setEditingTitle] = useState("");
  const importRef = useRef<HTMLInputElement>(null);
  const visibleProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    return [...projects]
      .filter((project) => {
        if (!normalizedQuery) return true;
        return (
          project.title.toLocaleLowerCase("pt-BR").includes(normalizedQuery) ||
          project.messages.some((message) =>
            message.content.toLocaleLowerCase("pt-BR").includes(normalizedQuery),
          )
        );
      })
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
      );
  }, [projects, query]);

  function saveRename() {
    const title = editingTitle.trim();
    if (editingId && title) onRename(editingId, title.slice(0, 80));
    setEditingId("");
    setEditingTitle("");
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Abrir lista de conversas"
          title="Conversas"
          disabled={busy}
        >
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-[92vw] max-w-[380px] flex-col gap-0 p-0">
        <SheetHeader className="border-b border-border px-5 pb-4 pt-6 pr-14">
          <SheetTitle>Histórias e conversas</SheetTitle>
          <SheetDescription>Salvas só neste navegador.</SheetDescription>
        </SheetHeader>

        <div className="space-y-3 border-b border-border p-4">
          <Button type="button" className="w-full justify-start" onClick={onNew} disabled={busy}>
            <Plus /> Nova conversa
          </Button>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Buscar conversas"
              placeholder="Buscar histórias e mensagens…"
              className="w-full rounded-xl border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-hidden focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-3">
          {visibleProjects.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {query ? "Nenhuma conversa encontrada." : "Suas conversas aparecerão aqui."}
            </p>
          ) : (
            visibleProjects.map((project) => (
              <div
                key={project.id}
                className={`group relative rounded-xl transition-colors ${project.id === activeId ? "bg-secondary/80" : "hover:bg-muted"}`}
              >
                {editingId === project.id ? (
                  <div className="flex gap-1 p-2">
                    <input
                      autoFocus
                      value={editingTitle}
                      maxLength={80}
                      onChange={(event) => setEditingTitle(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") saveRename();
                        if (event.key === "Escape") setEditingId("");
                      }}
                      aria-label="Novo nome da conversa"
                      className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                    />
                    <Button type="button" size="sm" onClick={saveRename}>
                      Salvar
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-start gap-1 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(project.id);
                        onOpenChange(false);
                      }}
                      disabled={busy}
                      className="min-w-0 flex-1 rounded-lg px-2 py-2 text-left disabled:opacity-50"
                    >
                      <span className="block truncate text-sm font-medium">{project.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {project.messages.at(-1)?.content || "Conversa vazia"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTogglePinned(project.id)}
                      aria-label={project.pinned ? "Desafixar favorita" : "Fixar favorita"}
                      title={project.pinned ? "Desafixar" : "Fixar"}
                      className={`mt-2 rounded-md p-1.5 hover:bg-background ${project.pinned ? "text-amber-500" : "text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100"}`}
                    >
                      <Star className="h-4 w-4" fill={project.pinned ? "currentColor" : "none"} />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Menu de ${project.title}`}
                          className="mt-2 rounded-md p-1.5 text-muted-foreground hover:bg-background"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setEditingId(project.id);
                            setEditingTitle(project.title);
                          }}
                        >
                          <Pencil /> Renomear
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onExportText(project)}>
                          <Download /> Exportar como TXT
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          disabled={busy}
                          onSelect={() => onDelete(project.id)}
                        >
                          <Trash2 /> Apagar conversa
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-border p-4">
          <Button type="button" variant="outline" onClick={onBackup}>
            <Download /> Baixar backup
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => importRef.current?.click()}
            disabled={busy}
          >
            <FileUp /> Importar backup
          </Button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            disabled={busy}
            className="hidden"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) onImportBackup(file);
              event.currentTarget.value = "";
            }}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
