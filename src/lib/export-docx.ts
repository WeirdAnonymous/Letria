/**
 * Exportação DOCX mínima (OOXML) sem dependências.
 * Gera um .docx que abre no Word, LibreOffice e Google Docs.
 */

function escapeXml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function paragraphXml(text: string, opts?: { bold?: boolean; heading?: boolean }) {
  const lines = text.split(/\n/);
  if (lines.length === 0) lines.push("");
  return lines
    .map((line) => {
      const content = escapeXml(line || " ");
      const runProps = opts?.bold || opts?.heading ? "<w:rPr><w:b/></w:rPr>" : "";
      const pPr = opts?.heading
        ? '<w:pPr><w:pStyle w:val="Heading1"/><w:spacing w:after="200"/></w:pPr>'
        : '<w:pPr><w:spacing w:after="120"/></w:pPr>';
      return `<w:p>${pPr}<w:r>${runProps}<w:t xml:space="preserve">${content}</w:t></w:r></w:p>`;
    })
    .join("");
}

export type DocxSection = {
  heading?: string;
  body: string;
};

/** Monta o XML principal do documento. */
function buildDocumentXml(title: string, sections: DocxSection[]) {
  const parts: string[] = [];
  parts.push(paragraphXml(title, { heading: true, bold: true }));
  for (const section of sections) {
    if (section.heading) parts.push(paragraphXml(section.heading, { heading: true, bold: true }));
    if (section.body.trim()) parts.push(paragraphXml(section.body));
    else parts.push(paragraphXml(""));
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${parts.join("\n")}
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DOC_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
</Relationships>`;

/** ZIP “store” (sem compressão) — suficiente para DOCX simples. */
function buildZip(files: { path: string; data: Uint8Array }[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  const u16 = (n: number) => {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setUint16(0, n, true);
    return b;
  };
  const u32 = (n: number) => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, n, true);
    return b;
  };

  const concat = (parts: Uint8Array[]) => {
    const total = parts.reduce((s, p) => s + p.length, 0);
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  };

  for (const file of files) {
    const name = encoder.encode(file.path);
    const data = file.data;
    const local = concat([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      name,
      data,
    ]);
    chunks.push(local);

    const centralEntry = concat([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name,
    ]);
    central.push(centralEntry);
    offset += local.length;
  }

  const centralDir = concat(central);
  const end = concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralDir.length),
    u32(offset),
    u16(0),
  ]);

  return new Blob([concat([...chunks, centralDir, end])], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

function strToBytes(text: string) {
  return new TextEncoder().encode(text);
}

/** Baixa um arquivo .docx no navegador. */
export function downloadDocx(filename: string, title: string, sections: DocxSection[]) {
  const safeName = filename.replace(/[^\w\u00C0-\u024f\- ]+/gi, "").trim() || "documento";
  const documentXml = buildDocumentXml(title, sections);
  const blob = buildZip([
    { path: "[Content_Types].xml", data: strToBytes(CONTENT_TYPES) },
    { path: "_rels/.rels", data: strToBytes(ROOT_RELS) },
    { path: "word/document.xml", data: strToBytes(documentXml) },
    { path: "word/_rels/document.xml.rels", data: strToBytes(DOC_RELS) },
  ]);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeName}.docx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function studioToDocxSections(data: {
  title: string;
  chapters: { title: string; content: string }[];
  characters: {
    name: string;
    age: string;
    role: string;
    appearance: string;
    personality: string;
    description: string;
    relationships: string;
    secrets: string;
  }[];
}): DocxSection[] {
  const sections: DocxSection[] = [];
  for (const chapter of data.chapters) {
    sections.push({
      heading: chapter.title || "Capítulo",
      body: chapter.content || "(vazio)",
    });
  }
  if (data.characters.length) {
    sections.push({
      heading: "Personagens",
      body: data.characters
        .map((c) => {
          const bits = [
            c.name,
            c.role && `Papel: ${c.role}`,
            c.age && `Idade: ${c.age}`,
            c.appearance && `Aparência: ${c.appearance}`,
            c.personality && `Personalidade: ${c.personality}`,
            c.description && c.description,
            c.relationships && `Relações: ${c.relationships}`,
            c.secrets && `Segredos: ${c.secrets}`,
          ].filter(Boolean);
          return bits.join("\n");
        })
        .join("\n\n"),
    });
  }
  return sections;
}
