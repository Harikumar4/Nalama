import { inflateRawSync } from "node:zlib";
import { DocumentConstant } from "@/lib/document/constant";
import { DocumentRefusedError } from "@/lib/document/error";

export class ZipInspector {
  static damaged(): DocumentRefusedError {
    return new DocumentRefusedError("This Word file is damaged and can't be opened.");
  }

  static tooLarge(): DocumentRefusedError {
    return new DocumentRefusedError("This Word file unpacks to something far too large, so it was refused.");
  }

  static entries(bytes: Uint8Array): { name: string; method: number; compressed: number; offset: number }[] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - 65535); at--) {
      if (view.getUint32(at, true) === 0x06054b50) {
        end = at;
        break;
      }
    }
    if (end < 0) throw ZipInspector.damaged();
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    if (count > DocumentConstant.MAX_ZIP_ENTRIES) throw new DocumentRefusedError("This Word file has far too many parts to be a normal document.");
    const found: { name: string; method: number; compressed: number; offset: number }[] = [];
    for (let index = 0; index < count; index++) {
      if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw ZipInspector.damaged();
      const nameLength = view.getUint16(at + 28, true);
      found.push({
        name: new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)),
        method: view.getUint16(at + 10, true),
        compressed: view.getUint32(at + 20, true),
        offset: view.getUint32(at + 42, true),
      });
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return found;
  }

  static unpackedSize(bytes: Uint8Array, entry: { method: number; compressed: number; offset: number }, budget: number): number {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (entry.offset + 30 > bytes.length || view.getUint32(entry.offset, true) !== 0x04034b50) throw ZipInspector.damaged();
    const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
    if (start + entry.compressed > bytes.length) throw ZipInspector.damaged();
    const data = bytes.subarray(start, start + entry.compressed);
    if (entry.method === 0) return data.length;
    if (entry.method !== 8) throw ZipInspector.damaged();
    try {
      return inflateRawSync(data, { maxOutputLength: Math.min(budget, DocumentConstant.MAX_ENTRY_BYTES) }).length;
    } catch (error) {
      if (error instanceof RangeError) throw ZipInspector.tooLarge();
      throw ZipInspector.damaged();
    }
  }

  static check(bytes: Uint8Array): void {
    const entries = ZipInspector.entries(bytes);
    if (!entries.some((entry) => entry.name === "word/document.xml")) throw new DocumentRefusedError("This isn't a Word document. Save it as .docx from Word and try again.");
    let budget = DocumentConstant.MAX_UNPACKED_BYTES;
    for (const entry of entries) {
      if (entry.name.endsWith("/")) continue;
      budget -= ZipInspector.unpackedSize(bytes, entry, budget + 1);
      if (budget < 0) throw ZipInspector.tooLarge();
    }
  }
}
