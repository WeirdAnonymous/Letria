/**
 * Exportação EPUB 2/3 mínima sem dependências.
 * Gera um .epub legível em leitores comuns (Apple Books, Calibre, Kindle via conversão).
 */
import { buildStoreZip, strToBytes } from "@/lib/zip-store";

function escapeXml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeHtml(text: string) {
  return escapeXml(text).replace(/\n/g, "<br/>");
}

function safeFilename(name: string, fallback = "obra") {
  return (name || fallback).replace(/[^\w\u00C0-\u024f\- ]+/gi, "").trim() || fallback;
}

function chapterXhtml(title: string, body: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="pt-BR" lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <title>${escapeXml(title)}</title>
  <style type="text/css">
    body { font-family: serif; line-height: 1.5; margin: 1.2em; }
    h1 { font-size: 1.4em; margin-bottom: 1em; }
    p { margin: 0 0 0.8em 0; text-align: justify; }
  </style>
</head>
<body>
  <h1>${escapeXml(title)}</h1>
  <p>${escapeHtml(body || "")}</p>
</body>
</html>`;
}

export function downloadEpub(
  filename: string,
  title: string,
  chapters: { title: string; content: string }[],
) {
  const bookTitle = title || "Obra";
  const list =
    chapters.length > 0
      ? chapters
      : [{ title: "Capítulo 1", content: "" }];

  const uid = `letria-${Date.now().toString(36)}`;
  const encoder = strToBytes;

  const manifestItems = list
    .map(
      (_, i) =>
        `    <item id="chap${i + 1}" href="chapter-${i + 1}.xhtml" media-type="application/xhtml+xml"/>`,
    )
    .join("\n");
  const spineItems = list.map((_, i) => `    <itemref idref="chap${i + 1}"/>`).join("\n");
  const navPoints = list
    .map((ch, i) => {
      const t = escapeXml(ch.title || `Capítulo ${i + 1}`);
      return `    <navPoint id="nav${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${t}</text></navLabel>
      <content src="chapter-${i + 1}.xhtml"/>
    </navPoint>`;
    })
    .join("\n");

  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:title>${escapeXml(bookTitle)}</dc:title>
    <dc:language>pt-BR</dc:language>
    <dc:identifier id="BookId">${uid}</dc:identifier>
    <dc:creator>Letria</dc:creator>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
${manifestItems}
  </manifest>
  <spine toc="ncx">
${spineItems}
  </spine>
</package>`;

  const tocNcx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${uid}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(bookTitle)}</text></docTitle>
  <navMap>
${navPoints}
  </navMap>
</ncx>`;

  const container = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

  const files: { path: string; data: Uint8Array }[] = [
    // mimetype deve ser o primeiro arquivo do EPUB (sem compressão — nosso zip já é store).
    { path: "mimetype", data: encoder("application/epub+zip") },
    { path: "META-INF/container.xml", data: encoder(container) },
    { path: "OEBPS/content.opf", data: encoder(contentOpf) },
    { path: "OEBPS/toc.ncx", data: encoder(tocNcx) },
  ];

  list.forEach((ch, i) => {
    files.push({
      path: `OEBPS/chapter-${i + 1}.xhtml`,
      data: encoder(chapterXhtml(ch.title || `Capítulo ${i + 1}`, ch.content || "")),
    });
  });

  const blob = buildStoreZip(files);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeFilename(filename)}.epub`;
  anchor.click();
  URL.revokeObjectURL(url);
}
