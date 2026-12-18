import ExcelJS from "exceljs";
import Papa from "papaparse";
import { SheetError } from "@/lib/patient/error";
import { PatientConstant } from "@/lib/patient/constant";
import { HeadingUtil } from "@/lib/patient/heading";
import type { ParsedSheet, SheetRow } from "@/lib/patient/type";
import { SheetUtil } from "@/lib/patient/sheetUtil";

export class SheetParser {
  static async parse(bytes: ArrayBuffer, fileName: string, sheetName = ""): Promise<ParsedSheet> {
    if (bytes.byteLength === 0) throw new SheetError("The file is empty.");
    if (bytes.byteLength > PatientConstant.MAX_FILE_BYTES) throw new SheetError("The file is larger than 4 MB.");
    const lower = fileName.toLowerCase();
    if (lower.endsWith(".xlsx")) return SheetParser.fromTabs(await SheetParser.readXlsx(bytes), fileName, sheetName);
    if (lower.endsWith(".csv")) {
      const grid = SheetParser.readCsv(SheetUtil.decode(bytes));
      return SheetParser.fromTabs([{ name: fileName, grid }], fileName, "");
    }
    throw new SheetError("Upload an .xlsx or .csv file.");
  }

  static fromTabs(tabs: { name: string; grid: SheetRow[] }[], fileName: string, wanted: string): ParsedSheet {
    const names = tabs.map((tab) => tab.name);
    const choice = tabs.find((tab) => tab.name === wanted);
    if (choice) return { ...SheetParser.table(choice.grid, fileName), sheetName: choice.name, sheetNames: names };
    let best: { sheet: ParsedSheet; rank: number } | null = null;
    let failure: SheetError | null = null;
    for (const tab of tabs) {
      try {
        const sheet = { ...SheetParser.table(tab.grid, fileName), sheetName: tab.name, sheetNames: names };
        const rank = HeadingUtil.score(sheet.headers) * 10000 + Math.min(sheet.rows.length, 9999);
        if (!best || rank > best.rank) best = { sheet, rank };
      } catch (error) {
        if (!(error instanceof SheetError)) throw error;
        failure ??= error;
      }
    }
    if (best) return best.sheet;
    throw failure ?? new SheetError("No table found.");
  }

  static async readXlsx(bytes: ArrayBuffer): Promise<{ name: string; grid: SheetRow[] }[]> {
    SheetUtil.checkWorkbook(bytes);
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(bytes);
    } catch (error) {
      if (error instanceof Error) throw new SheetError("This file couldn't be read as an Excel workbook.");
      throw error;
    }
    const visible = workbook.worksheets.filter((sheet) => sheet.state === "visible");
    const sheets = visible.length ? visible : workbook.worksheets;
    if (sheets.length === 0) throw new SheetError("The workbook has no sheet.");
    return sheets.map((sheet) => {
      const grid: SheetRow[] = [];
      sheet.eachRow({ includeEmpty: false }, (row) => {
        const cells: string[] = [];
        for (let column = 1; column <= row.cellCount; column += 1) {
          cells.push(SheetParser.cellText(row.getCell(column).value));
        }
        grid.push({ row: row.number, cells });
      });
      return { name: sheet.name, grid };
    });
  }

  static readCsv(text: string): SheetRow[] {
    const result = Papa.parse<string[]>(text, { skipEmptyLines: false });
    return result.data.map((cells, i) => ({ row: i + 1, cells: cells.map((cell) => String(cell ?? "")) }));
  }

  static cellText(value: ExcelJS.CellValue): string {
    if (value === null || value === undefined) return "";
    if (value instanceof Date) return SheetParser.dateText(value);
    if (typeof value === "number") return Number.isInteger(value) ? String(value) : value.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
    if (typeof value === "string" || typeof value === "boolean") return String(value);
    if ("richText" in value) return value.richText.map((part) => part.text).join("");
    if ("hyperlink" in value) return value.text;
    if ("error" in value) return "";
    if ("result" in value && value.result !== undefined) return SheetParser.cellText(value.result as ExcelJS.CellValue);
    return "";
  }

  static dateText(date: Date): string {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  }

  static table(grid: SheetRow[], fileName: string): ParsedSheet {
    const found = SheetUtil.locateHeader(grid);
    if (!found) throw new SheetError("No table found. The first row should hold the column headings.");
    const { headers, next } = found;
    const body = grid.slice(next).map((line) => ({
      row: line.row,
      cells: headers.map((_, i) => (line.cells[i] ?? "").trim()),
    }));
    const filled = body.filter((line) => line.cells.some((cell) => cell));
    const kept = SheetUtil.dropFooters(filled);
    if (kept.length === 0) throw new SheetError("The sheet has headings but no patients under them.");
    if (kept.length > PatientConstant.MAX_ROWS) throw new SheetError(`Up to ${PatientConstant.MAX_ROWS} rows per import.`);
    return { fileName, sheetName: "", sheetNames: [], headers, rows: kept, skippedLines: filled.length - kept.length };
  }
}
