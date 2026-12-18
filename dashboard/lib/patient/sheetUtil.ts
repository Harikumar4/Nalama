import { SheetError } from "@/lib/patient/error";
import { PatientConstant } from "@/lib/patient/constant";
import { HeadingUtil } from "@/lib/patient/heading";
import type { SheetRow } from "@/lib/patient/type";
import { PatientUtil } from "@/lib/patient/util";

export class SheetUtil {
  static checkWorkbook(bytes: ArrayBuffer): void {
    const head = new Uint8Array(bytes.slice(0, 8));
    if (head[0] === 0x50 && head[1] === 0x4b) return;
    if (head[0] === 0xd0 && head[1] === 0xcf) throw new SheetError("This is an old .xls file. Save it as .xlsx in Excel and upload that.");
    throw new SheetError("This isn't a real Excel (.xlsx) file.");
  }

  static binaryKind(head: Uint8Array): string | null {
    const starts = (...sig: number[]) => sig.every((byte, i) => head[i] === byte);
    if (starts(0x50, 0x4b, 0x03, 0x04)) return "Excel workbook";
    if (starts(0xd0, 0xcf, 0x11, 0xe0)) return "old Excel workbook";
    if (starts(0xff, 0xd8, 0xff) || starts(0x89, 0x50, 0x4e, 0x47) || starts(0x47, 0x49, 0x46, 0x38) || starts(0x52, 0x49, 0x46, 0x46)) return "picture";
    if (starts(0x25, 0x50, 0x44, 0x46)) return "PDF";
    return null;
  }

  static decode(bytes: ArrayBuffer): string {
    const data = new Uint8Array(bytes);
    if (data[0] === 0xff && data[1] === 0xfe) return new TextDecoder("utf-16le").decode(data.subarray(2));
    if (data[0] === 0xfe && data[1] === 0xff) return new TextDecoder("utf-16be").decode(data.subarray(2));
    const kind = SheetUtil.binaryKind(data);
    if (kind) throw new SheetError(`This is a ${kind} renamed to .csv. Upload a real .csv or .xlsx file.`);
    if (data.subarray(0, 4096).includes(0)) throw new SheetError("This doesn't look like a text file. Upload a real .csv or .xlsx file.");
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(data).replace(/^\uFEFF/, "");
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      return new TextDecoder("windows-1252").decode(data);
    }
  }

  static looksLikeData(cells: string[]): boolean {
    return cells.some((cell) => {
      const text = cell.trim();
      if (!text) return false;
      if (PatientUtil.parseDate(text) && /\d/.test(text) && text.length >= 6) return true;
      return /^\+?[\d\s-]{9,}$/.test(text);
    });
  }

  static locateHeader(grid: SheetRow[]): { headers: string[]; next: number } | null {
    const scan = Math.min(grid.length, PatientConstant.HEADER_SCAN_ROWS);
    let best: { headers: string[]; next: number; score: number } | null = null;
    for (let i = 0; i < scan; i += 1) {
      const single = grid[i].cells.map((cell) => cell.trim());
      let pick = { headers: single, next: i + 1, score: HeadingUtil.score(single) };
      const below = grid[i + 1];
      if (below && !SheetUtil.looksLikeData(below.cells)) {
        const width = Math.max(single.length, below.cells.length);
        const joined = Array.from({ length: width }, (_, j) => HeadingUtil.join(single[j] ?? "", below.cells[j] ?? ""));
        const changed = joined.some((heading, j) => heading !== (single[j] ?? ""));
        const score = HeadingUtil.score(joined);
        if (changed && score >= pick.score) pick = { headers: joined, next: i + 2, score };
      }
      if (pick.score >= PatientConstant.HEADER_MIN_MATCHES && (!best || pick.score > best.score)) best = pick;
    }
    if (best) return { headers: best.headers, next: best.next };
    const first = grid.findIndex((line) => line.cells.filter((cell) => cell.trim()).length >= 2);
    if (first < 0) return null;
    return { headers: grid[first].cells.map((cell) => cell.trim()), next: first + 1 };
  }

  static dropFooters(rows: SheetRow[]): SheetRow[] {
    const kept = rows.filter((line) => {
      const first = line.cells.find((cell) => cell.trim()) ?? "";
      return !PatientConstant.FOOTER_PATTERN.test(first);
    });
    while (kept.length > 1) {
      const cells = kept[kept.length - 1].cells.filter((cell) => cell.trim());
      const lone = cells.length === 1 && (/^[\d.,\s]+$/.test(cells[0]) || cells[0].includes(":"));
      if (!lone) break;
      kept.pop();
    }
    return kept;
  }
}
