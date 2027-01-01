import { DocumentChecker } from "@/lib/document/checker";
import { DocumentRefusedError } from "@/lib/document/error";
import { PlanConstant } from "@/lib/plan/constant";
import type { PlanFile, PlanOwnFile } from "@/lib/plan/type";

export type PlanDownload = (storagePath: string) => Promise<Uint8Array | null>;

export class PlanFileReader {
  static async text(bytes: Uint8Array, storagePath: string): Promise<string | null> {
    try {
      return (storagePath.endsWith(".pdf") ? await DocumentChecker.pdfText(bytes) : await DocumentChecker.docxText(bytes)).trim();
    } catch (error) {
      if (error instanceof DocumentRefusedError) return null;
      throw error;
    }
  }

  static async read(files: PlanFile[], download: PlanDownload): Promise<{ files: PlanOwnFile[]; leftOut: boolean }> {
    const out: PlanOwnFile[] = [];
    let room = PlanConstant.MAX_OWN_CHARS;
    let leftOut = false;
    for (const file of files) {
      const bytes = room > 0 ? await download(file.storagePath) : null;
      const text = bytes ? await PlanFileReader.text(bytes, file.storagePath) : null;
      if (!text) {
        leftOut = true;
        continue;
      }
      if (text.length > room) leftOut = true;
      out.push({ number: out.length + 1, documentId: file.id, fileName: file.fileName, text: text.slice(0, room) });
      room -= Math.min(room, text.length);
    }
    return { files: out, leftOut };
  }
}
