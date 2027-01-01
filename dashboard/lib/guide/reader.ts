import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import type { FileKind } from "@/lib/document/type";
import { ZipInspector } from "@/lib/document/zip";
import { DocumentRefusedError } from "@/lib/document/error";
import { GuideReadError } from "@/lib/guide/error";
import type { GuidePage } from "@/lib/guide/type";

export class GuideReader {
  static kind(storagePath: string): FileKind {
    if (storagePath.endsWith(".pdf")) return "pdf";
    if (storagePath.endsWith(".docx")) return "docx";
    throw new GuideReadError("unknown file type");
  }

  static async pages(bytes: Uint8Array, kind: FileKind): Promise<GuidePage[]> {
    return kind === "pdf" ? GuideReader.pdf(bytes) : GuideReader.docx(bytes);
  }

  static async pdf(bytes: Uint8Array): Promise<GuidePage[]> {
    try {
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const { text } = await extractText(pdf, { mergePages: false });
      return text.map((page, index) => ({ page: index + 1, wrapped: true, lines: page.split("\n") }));
    } catch (error) {
      if (error instanceof Error && /Exception$/.test(error.name)) throw new GuideReadError(error.name);
      throw error;
    }
  }

  static async docx(bytes: Uint8Array): Promise<GuidePage[]> {
    try {
      ZipInspector.check(bytes);
    } catch (error) {
      if (error instanceof DocumentRefusedError) throw new GuideReadError("unsafe Word file");
      throw error;
    }
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) }).catch(() => null);
    if (!result) throw new GuideReadError("damaged Word file");
    return [{ page: null, wrapped: false, lines: result.value.split(/\n+/) }];
  }
}
