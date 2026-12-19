import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { DocumentConstant } from "@/lib/document/constant";
import { DocumentRefusedError } from "@/lib/document/error";
import type { FileKind } from "@/lib/document/type";
import { ZipInspector } from "@/lib/document/zip";

export class DocumentChecker {
  static startsWith(bytes: Uint8Array, magic: number[]): boolean {
    return magic.every((value, index) => bytes[index] === value);
  }

  static kind(bytes: Uint8Array): FileKind {
    if (bytes.length === 0) throw new DocumentRefusedError("This file is empty.");
    if (bytes.length > DocumentConstant.MAX_BYTES) throw new DocumentRefusedError("This file is bigger than 10 MB.");
    if (DocumentChecker.startsWith(bytes, DocumentConstant.PDF_MAGIC)) return "pdf";
    if (DocumentChecker.startsWith(bytes, DocumentConstant.ZIP_MAGIC)) return "docx";
    if (DocumentChecker.startsWith(bytes, DocumentConstant.OLE_MAGIC)) {
      throw new DocumentRefusedError("This is a password-protected or old-format Word file. Save it as a normal .docx without a password and try again.");
    }
    throw new DocumentRefusedError("This isn't a PDF or a Word (.docx) file, whatever its name says.");
  }

  static async check(bytes: Uint8Array, expected: FileKind): Promise<void> {
    const kind = DocumentChecker.kind(bytes);
    if (kind !== expected) throw new DocumentRefusedError(`This file says it is a .${expected} but it is really a ${kind === "pdf" ? "PDF" : "Word"} file. Rename it correctly and try again.`);
    const text = kind === "pdf" ? await DocumentChecker.pdfText(bytes) : await DocumentChecker.docxText(bytes);
    DocumentChecker.requireEnglish(text.slice(0, DocumentConstant.MAX_TEXT_CHARS));
  }

  static async pdfText(bytes: Uint8Array): Promise<string> {
    try {
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      if (pdf.numPages > DocumentConstant.MAX_PAGES) throw new DocumentRefusedError(`This PDF has ${pdf.numPages} pages. The limit is ${DocumentConstant.MAX_PAGES}.`);
      const { text } = await extractText(pdf, { mergePages: true });
      return text;
    } catch (error) {
      if (error instanceof DocumentRefusedError) throw error;
      if (error instanceof Error && error.name === "PasswordException") throw new DocumentRefusedError("This PDF is password-protected. Remove the password and try again.");
      throw new DocumentRefusedError("This PDF is damaged and can't be read.");
    }
  }

  static async docxText(bytes: Uint8Array): Promise<string> {
    ZipInspector.check(bytes);
    try {
      const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      return result.value;
    } catch {
      throw new DocumentRefusedError("This Word file is damaged and can't be read.");
    }
  }

  static requireEnglish(text: string): void {
    const letters = text.match(/\p{L}/gu) ?? [];
    if (letters.length < DocumentConstant.MIN_LETTERS) {
      throw new DocumentRefusedError("No readable text was found. A photo or scan of a page can't be used. Upload a PDF or Word file with real text.");
    }
    const latin = letters.filter((letter) => /[A-Za-z\u00C0-\u024F]/.test(letter)).length;
    if (latin / letters.length < DocumentConstant.MIN_LATIN_SHARE) {
      throw new DocumentRefusedError("This file doesn't look like it is written in English. Only English files can be used for now.");
    }
  }
}
