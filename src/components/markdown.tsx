import { createElement, type ReactNode } from "react";

function inline(content: string): ReactNode[] {
  const tokenPattern =
    /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)\s]+\))/g;
  const result: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenPattern.exec(content)) !== null) {
    if (match.index > cursor) result.push(content.slice(cursor, match.index));
    const token = match[0];
    if (token.startsWith("**") || token.startsWith("__")) {
      result.push(<strong key={match.index}>{inline(token.slice(2, -2))}</strong>);
    } else if (token.startsWith("~~")) {
      result.push(<del key={match.index}>{inline(token.slice(2, -2))}</del>);
    } else if (token.startsWith("*") || token.startsWith("_")) {
      result.push(<em key={match.index}>{inline(token.slice(1, -1))}</em>);
    } else if (token.startsWith("`")) {
      result.push(
        <code key={match.index} className="rounded bg-background/80 px-1.5 py-0.5 text-[0.9em]">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const link = /^\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\)$/.exec(token);
      if (link) {
        result.push(
          <a
            key={match.index}
            href={link[2]}
            target="_blank"
            rel="noreferrer"
            className="text-primary underline underline-offset-2"
          >
            {link[1]}
          </a>,
        );
      } else {
        result.push(token);
      }
    }
    cursor = match.index + token.length;
  }

  if (cursor < content.length) result.push(content.slice(cursor));
  return result;
}

function isBlockStart(line: string) {
  return (
    /^#{1,6}\s/.test(line) ||
    /^```/.test(line) ||
    /^\s*[-*+]\s+/.test(line) ||
    /^\s*\d+[.)]\s+/.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*(?:---+|___+|\*\*\*+)\s*$/.test(line)
  );
}

export function Markdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^```/.test(line)) {
      const language = line.slice(3).trim();
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !/^```/.test(lines[index] ?? "")) {
        codeLines.push(lines[index] ?? "");
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <pre
          key={`code-${index}`}
          className="overflow-x-auto rounded-lg bg-background/80 p-3 text-sm"
        >
          <code data-language={language || undefined}>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = (heading[1] ?? "#").length;
      const tag = `h${level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
      blocks.push(
        createElement(
          tag,
          { key: `heading-${index}`, className: "font-semibold leading-snug" },
          inline(heading[2] ?? ""),
        ),
      );
      index += 1;
      continue;
    }

    if (/^\s*(?:---+|___+|\*\*\*+)\s*$/.test(line)) {
      blocks.push(<hr key={`rule-${index}`} className="border-border" />);
      index += 1;
      continue;
    }

    const unordered = /^\s*[-*+]\s+/.test(line);
    const ordered = /^\s*\d+[.)]\s+/.test(line);
    if (unordered || ordered) {
      const items: ReactNode[] = [];
      while (index < lines.length) {
        const itemLine = lines[index] ?? "";
        const match = unordered
          ? /^\s*[-*+]\s+(.*)$/.exec(itemLine)
          : /^\s*\d+[.)]\s+(.*)$/.exec(itemLine);
        if (!match) break;
        items.push(<li key={index}>{inline(match[1] ?? "")}</li>);
        index += 1;
      }
      const List = unordered ? "ul" : "ol";
      blocks.push(
        <List
          key={`list-${index}`}
          className={unordered ? "list-disc space-y-1 pl-5" : "list-decimal space-y-1 pl-5"}
        >
          {items}
        </List>,
      );
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index] ?? "")) {
        quoteLines.push((lines[index] ?? "").replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote
          key={`quote-${index}`}
          className="border-l-2 border-primary/50 pl-3 text-muted-foreground"
        >
          {quoteLines.map((quoteLine, quoteIndex) => (
            <span key={quoteIndex}>
              {quoteIndex > 0 && <br />}
              {inline(quoteLine)}
            </span>
          ))}
        </blockquote>,
      );
      continue;
    }

    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index]?.trim() && !isBlockStart(lines[index] ?? "")) {
      paragraph.push(lines[index] ?? "");
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${index}`}>
        {paragraph.map((paragraphLine, lineIndex) => (
          <span key={lineIndex}>
            {lineIndex > 0 && <br />}
            {inline(paragraphLine)}
          </span>
        ))}
      </p>,
    );
  }

  return <div className="min-w-0 space-y-3 break-words [overflow-wrap:anywhere] [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_pre]:max-w-full">{blocks}</div>;
}
