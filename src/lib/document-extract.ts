import { MAX_INPUT_CHARS } from "@/lib/local-data";

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export async function extractDocumentText(file: File) {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("O arquivo ultrapassa o limite de 25 MB.");
  }

  const extension = file.name.split(".").pop()?.toLocaleLowerCase("pt-BR");
  let text = "";

  if (extension === "txt") {
    text = await file.text();
  } else if (extension === "docx") {
    const module = (await import("mammoth")) as unknown as {
      default?: {
        extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
      };
      extractRawText?: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
    const mammoth = module.default ?? module;
    if (!mammoth.extractRawText) throw new Error("Não consegui abrir este arquivo do Word.");
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    text = result.value;
  } else if (extension === "pdf") {
    const [{ GlobalWorkerOptions, getDocument }, worker] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.mjs?url"),
    ]);
    GlobalWorkerOptions.workerSrc = worker.default;
    const loadingTask = getDocument({ data: await file.arrayBuffer() });
    const document = await loadingTask.promise;
    const pages: string[] = [];
    try {
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        const pageText = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
        pages.push(pageText);
        if (pages.join("\n").length > MAX_INPUT_CHARS) {
          throw new Error(
            `O texto extraído ultrapassa o limite de ${MAX_INPUT_CHARS.toLocaleString("pt-BR")} caracteres.`,
          );
        }
      }
    } finally {
      await loadingTask.destroy();
    }
    text = pages.join("\n\n");
  } else {
    throw new Error("Escolha um arquivo .txt, .docx ou .pdf.");
  }

  const cleaned = text.replace(/\r\n?/g, "\n").trim();
  if (!cleaned) {
    throw new Error("Não encontrei texto legível nesse arquivo. PDFs escaneados precisam de OCR.");
  }
  if (cleaned.length > MAX_INPUT_CHARS) {
    throw new Error(
      `O texto extraído ultrapassa o limite de ${MAX_INPUT_CHARS.toLocaleString("pt-BR")} caracteres.`,
    );
  }
  return cleaned;
}
