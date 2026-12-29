import { useEffect, useRef, type ReactNode } from "react";
import { Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Undo2, Redo2 } from "lucide-react";

type Props = {
  chapterId: string;
  html: string;
  plainText: string;
  onChange: (value: { html: string; text: string }) => void;
};

const allowedTags = new Set(["P", "BR", "STRONG", "B", "EM", "I", "U", "H1", "H2", "H3", "UL", "OL", "LI", "BLOCKQUOTE", "SPAN", "DIV", "FONT"]);
export function sanitizeStudioHtml(input: string) {
  if (typeof DOMParser === "undefined") return input;
  const doc = new DOMParser().parseFromString(input, "text/html");
  const clean = (node: Node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as HTMLElement;
        if (element.tagName === "FONT") {
          const span = doc.createElement("span");
          const face = element.getAttribute("face");
          const size = element.getAttribute("size");
          if (face) span.style.fontFamily = face;
          if (size) span.style.fontSize = ({ "1": "0.75rem", "2": "0.875rem", "3": "1rem", "4": "1.125rem", "5": "1.5rem", "6": "1.875rem", "7": "2.25rem" } as Record<string, string>)[size] || "1rem";
          span.innerHTML = element.innerHTML;
          element.replaceWith(span);
          clean(span);
          return;
        }
        if (!allowedTags.has(element.tagName)) {
          element.replaceWith(...[...element.childNodes]);
          return;
        }
        [...element.attributes].forEach((attribute) => {
          if (attribute.name !== "style") element.removeAttribute(attribute.name);
        });
        if (element.hasAttribute("style")) {
          const style = element.style;
          const safe = ["font-family", "font-size", "text-align", "font-weight", "font-style", "text-decoration"].filter((name) => style.getPropertyValue(name));
          const value = safe.map((name) => `${name}:${style.getPropertyValue(name)}`).join(";");
          if (value) element.setAttribute("style", value); else element.removeAttribute("style");
        }
        clean(element);
      } else if (child.nodeType !== Node.TEXT_NODE) child.remove();
    });
  };
  clean(doc.body);
  return doc.body.innerHTML;
}

function plainFromHtml(html: string) {
  if (typeof DOMParser === "undefined") return html.replace(/<[^>]*>/g, " ");
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.innerText || doc.body.textContent || "").replace(/\u00a0/g, " ");
}
function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/\n/g, "<br>");
}

export function StudioRichEditor({ chapterId, html, plainText, onChange }: Props) {
  const editor = useRef<HTMLDivElement>(null);
  const initializedFor = useRef("");
  const savedRange = useRef<Range | null>(null);

  function rememberSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !editor.current) return;
    const range = selection.getRangeAt(0);
    if (editor.current.contains(range.commonAncestorContainer)) savedRange.current = range.cloneRange();
  }

  function restoreSelection() {
    if (!savedRange.current || !editor.current) return;
    editor.current.focus();
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(savedRange.current);
  }
  useEffect(() => {
    if (!editor.current || initializedFor.current === chapterId) return;
    editor.current.innerHTML = sanitizeStudioHtml(html || (plainText ? `<p>${escapeHtml(plainText)}</p>` : ""));
    initializedFor.current = chapterId;
  }, [chapterId, html, plainText]);

  function command(name: string, value?: string) {
    restoreSelection();
    editor.current?.focus();
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(name, false, value);
    if (editor.current) {
      const safe = sanitizeStudioHtml(editor.current.innerHTML);
      onChange({ html: safe, text: plainFromHtml(safe) });
      rememberSelection();
    }
  }
  function block(tag: string) { command("formatBlock", tag); }
  const tool = (label: string, icon: ReactNode, action: () => void) => (
    <button type="button" title={label} aria-label={label} onMouseDown={(event) => event.preventDefault()} onClick={action} className="rounded-lg border border-border bg-background p-2 text-muted-foreground hover:bg-muted hover:text-foreground">{icon}</button>
  );

  return <div className="studio-rich-editor overflow-hidden rounded-xl border border-border bg-background">
    <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/50 p-2">
      <select aria-label="Estilo do parágrafo" defaultValue="P" onMouseDown={rememberSelection} onFocus={rememberSelection} onChange={(event) => block(event.target.value)} className="h-9 rounded-lg border border-border bg-card px-2 text-sm">
        <option value="P">Texto normal</option><option value="H1">Título</option><option value="H2">Subtítulo</option><option value="H3">Título menor</option><option value="BLOCKQUOTE">Citação</option>
      </select>
      <select aria-label="Fonte" defaultValue="Georgia" onMouseDown={rememberSelection} onFocus={rememberSelection} onChange={(event) => command("fontName", event.target.value)} className="h-9 max-w-36 rounded-lg border border-border bg-card px-2 text-sm">
        <option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Arial">Arial</option><option value="Verdana">Verdana</option>
      </select>
      <select aria-label="Tamanho da fonte" defaultValue="3" onMouseDown={rememberSelection} onFocus={rememberSelection} onChange={(event) => command("fontSize", event.target.value)} className="h-9 rounded-lg border border-border bg-card px-2 text-sm">
        <option value="2">Pequeno</option><option value="3">Normal</option><option value="4">Grande</option><option value="5">Maior</option><option value="6">Muito grande</option>
      </select>
      <span className="mx-1 h-6 w-px bg-border" />
      {tool("Negrito", <Bold className="h-4 w-4" />, () => command("bold"))}
      {tool("Itálico", <Italic className="h-4 w-4" />, () => command("italic"))}
      {tool("Sublinhado", <Underline className="h-4 w-4" />, () => command("underline"))}
      <span className="mx-1 h-6 w-px bg-border" />
      {tool("Alinhar à esquerda", <AlignLeft className="h-4 w-4" />, () => command("justifyLeft"))}
      {tool("Centralizar", <AlignCenter className="h-4 w-4" />, () => command("justifyCenter"))}
      {tool("Alinhar à direita", <AlignRight className="h-4 w-4" />, () => command("justifyRight"))}
      {tool("Lista", <List className="h-4 w-4" />, () => command("insertUnorderedList"))}
      {tool("Lista numerada", <ListOrdered className="h-4 w-4" />, () => command("insertOrderedList"))}
      {tool("Desfazer", <Undo2 className="h-4 w-4" />, () => command("undo"))}
      {tool("Refazer", <Redo2 className="h-4 w-4" />, () => command("redo"))}
    </div>
    <div ref={editor} role="textbox" aria-label="Texto do capítulo" aria-multiline="true" contentEditable suppressContentEditableWarning onInput={() => {
      if (!editor.current) return;
      const safe = sanitizeStudioHtml(editor.current.innerHTML);
      onChange({ html: safe, text: plainFromHtml(safe) });
    }} onBlur={() => {
      if (!editor.current) return;
      const safe = sanitizeStudioHtml(editor.current.innerHTML);
      if (editor.current.innerHTML !== safe) editor.current.innerHTML = safe;
    }} data-placeholder="Comece a escrever aqui..." className="manuscript-editor min-h-[420px] w-full bg-transparent px-4 py-5 text-base leading-8 outline-none" />
  </div>;
}
