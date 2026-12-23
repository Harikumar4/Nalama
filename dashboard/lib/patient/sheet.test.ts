import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { SheetError } from "@/lib/patient/error";
import { ImportService } from "@/lib/patient/importer";
import { HeadingUtil } from "@/lib/patient/heading";
import { SheetParser } from "@/lib/patient/sheet";

const encode = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer as ArrayBuffer;

describe("finding the table in a messy CSV", () => {
  it("skips title lines with several filled cells and keeps real row numbers", async () => {
    const text = [
      "Ortho ward, Discharge list, December",
      "Prepared by,Sister A,,",
      "",
      "Pt. Name,Mob. No.,Procedure,D.O.D",
      "Asha Test,9876543210,TKR,05/12/2026",
      "",
      "Ravi Test,9876543211,THR,06/12/2026",
      "Total,2,,",
    ].join("\n");
    const sheet = await SheetParser.parse(encode(text), "list.csv");
    expect(sheet.headers).toEqual(["Pt. Name", "Mob. No.", "Procedure", "D.O.D"]);
    expect(sheet.rows.map((row) => row.row)).toEqual([5, 7]);
    expect(sheet.skippedLines).toBe(1);
  });

  it("joins a heading split over two rows", async () => {
    const text = ["Patient,Mobile,Discharge,Surgery", "Name,No.,Date,Name", "Asha Test,9876543210,05/12/2026,TKR"].join("\n");
    const sheet = await SheetParser.parse(encode(text), "split.csv");
    expect(HeadingUtil.guess(sheet.headers)).toMatchObject({ fullName: 0, phone: 1, dischargeDate: 2, surgeryName: 3 });
    expect(sheet.rows.map((row) => row.row)).toEqual([3]);
  });

  it("refuses a sheet with headings and no rows", async () => {
    await expect(SheetParser.parse(encode("Name,Phone,Surgery,Discharge date\n,,,\n"), "empty.csv")).rejects.toThrow(/no patients/);
  });
});

describe("what a CSV may be encoded as", () => {
  it("reads Excel's Unicode text (UTF-16 with tabs) and Windows encoding", async () => {
    const utf16 = new Uint8Array([0xff, 0xfe, ...new Uint8Array(new Uint16Array([...("Name\tPhone\tSurgery\tDischarge date\nZoë Test\t9876543210\tTKR\t05/12/2026\n")].map((c) => c.charCodeAt(0))).buffer)]);
    const first = await SheetParser.parse(utf16.buffer as ArrayBuffer, "u.csv");
    expect(first.rows[0].cells[0]).toBe("Zoë Test");
    const latin = new Uint8Array([...new TextEncoder().encode("Name,Phone,Surgery,Discharge date\nJos"), 0xe9, ...new TextEncoder().encode(" Test,9876543210,TKR,05/12/2026\n")]);
    const second = await SheetParser.parse(latin.buffer as ArrayBuffer, "w.csv");
    expect(second.rows[0].cells[0]).toBe("José Test");
  });

  it("refuses a photo or an Excel file renamed to .csv", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]).buffer as ArrayBuffer;
    await expect(SheetParser.parse(jpeg, "photo.csv")).rejects.toBeInstanceOf(SheetError);
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]).buffer as ArrayBuffer;
    await expect(SheetParser.parse(zip, "book.csv")).rejects.toThrow(/Excel workbook renamed/);
    await expect(SheetParser.parse(encode("just text"), "fake.xlsx")).rejects.toBeInstanceOf(SheetError);
  });
});

describe("workbooks with several tabs", () => {
  const build = async (): Promise<ArrayBuffer> => {
    const book = new ExcelJS.Workbook();
    const notes = book.addWorksheet("Notes");
    notes.addRow(["Remember to call the ward"]);
    notes.addRow(["Total", 3]);
    const list = book.addWorksheet("Discharges Dec");
    list.addRow(["Ortho discharges", "", "", ""]);
    list.addRow([]);
    list.addRow(["Name", "Mobile", "Surgery", "Discharge Date"]);
    list.addRow(["Asha Test", 9876543210, "TKR", new Date(Date.UTC(2026, 11, 5))]);
    const other = book.addWorksheet("Archive");
    other.addRow(["Name", "Mobile", "Surgery", "Discharge Date"]);
    other.addRow(["Old Test", 9876543299, "THR", "01/01/2026"]);
    other.addRow(["Older Test", 9876543298, "THR", "01/01/2025"]);
    return (await book.xlsx.writeBuffer()) as ArrayBuffer;
  };

  it("picks the tab that looks most like a patient list, keeps real row numbers, and can switch", async () => {
    const bytes = await build();
    const sheet = await SheetParser.parse(bytes, "book.xlsx");
    expect(sheet.sheetNames).toEqual(["Notes", "Discharges Dec", "Archive"]);
    expect(sheet.sheetName).not.toBe("Notes");
    const dec = await SheetParser.parse(bytes, "book.xlsx", "Discharges Dec");
    expect(dec.rows).toEqual([{ row: 4, cells: ["Asha Test", "9876543210", "TKR", "2026-12-05"] }]);
    const archive = await SheetParser.parse(bytes, "book.xlsx", "Archive");
    expect(archive.rows.length).toBe(2);
  });
});

describe("reading one row", () => {
  const mapping = { fullName: 0, phone: 1, surgeryName: 2, dischargeDate: 3, language: 4, surgeryDate: 5, age: 6, gender: 7 };

  it("imports a patient with an unreadable optional value and warns", () => {
    const built = ImportService.draft(["Asha Test", "9876543210", "TKR", "05/12/2026", "Klingon", "someday", "old", "?"], mapping);
    expect("draft" in built).toBe(true);
    if ("draft" in built) {
      expect(built.draft.language).toBeNull();
      expect(built.draft.surgeryDate).toBeNull();
      expect(built.draft.age).toBeNull();
      expect(built.draft.gender).toBeNull();
      expect(built.warnings.length).toBe(4);
    }
  });

  it("uses the first of two phone numbers and says so", () => {
    const built = ImportService.draft(["Asha Test", "9876543210 / 9876543211", "TKR", "05/12/2026"], mapping);
    if (!("draft" in built)) throw new Error("expected a draft");
    expect(built.draft.phone).toBe("9876543210");
    expect(built.warnings[0]).toMatch(/Two phone numbers/);
  });

  it("makes a row bad only when a required field is missing or unreadable", () => {
    expect(ImportService.draft(["", "9876543210", "TKR", "05/12/2026"], mapping)).toEqual({ reason: "No patient name." });
    expect(ImportService.draft(["A", "12", "TKR", "05/12/2026"], mapping)).toHaveProperty("reason");
    expect(ImportService.draft(["A", "9876543210", "TKR", "later"], mapping)).toHaveProperty("reason");
  });

  it("makes a row bad, with a clear reason, for every kind of wrong phone number", () => {
    const reasons = (phone: string) => {
      const built = ImportService.draft(["Asha Test", phone, "TKR", "05/12/2026"], mapping);
      return "reason" in built ? built.reason : null;
    };
    expect(reasons("987654321")).toMatch(/too few digits/);
    expect(reasons("98765432101")).toMatch(/Indian mobile|too many/);
    expect(reasons("98765abc10")).toMatch(/letters/);
    expect(reasons("+1 415 555 2671")).toMatch(/Indian mobile/);
    expect(reasons("5876543210")).toMatch(/start with 6, 7, 8 or 9/);
    expect(reasons("9.00001E+09")).toMatch(/Excel shortened.*Number or Text/);
  });

  it("uses the first valid number when the first piece is bad, and warns", () => {
    const built = ImportService.draft(["Asha Test", "12345 / 9876543210 / 9876543211", "TKR", "05/12/2026"], mapping);
    if (!("draft" in built)) throw new Error("expected a draft");
    expect(built.draft.phone).toBe("9876543210");
    expect(built.warnings[0]).toMatch(/Two phone numbers/);
    expect(built.warnings[1]).toMatch(/"12345".*Ignored it and used 9876543210/);
  });

  it("warns, naming the number, when only one of two is valid", () => {
    const built = ImportService.draft(["Asha Test", "9876543210 / 98765", "TKR", "05/12/2026"], mapping);
    if (!("draft" in built)) throw new Error("expected a draft");
    expect(built.draft.phone).toBe("9876543210");
    expect(built.warnings).toEqual([`"98765" in the phone cell isn't a valid mobile number. Ignored it and used 9876543210.`]);
    const single = ImportService.draft(["Asha Test", "9876543210", "TKR", "05/12/2026"], mapping);
    if (!("draft" in single)) throw new Error("expected a draft");
    expect(single.warnings).toEqual([]);
  });

  it("reads a discharge date that has a time after it", () => {
    const built = ImportService.draft(["Asha Test", "9876543210", "TKR", "11/12/2026 14:30"], mapping, new Date("2026-12-19T00:00:00Z"));
    if (!("draft" in built)) throw new Error("expected a draft");
    expect(built.draft.dischargeDate).toBe("2026-12-11");
  });

  it("makes a row bad when the discharge date is more than 60 days ahead", () => {
    const now = new Date("2026-12-19T00:00:00Z");
    const near = ImportService.draft(["Asha Test", "9876543210", "TKR", "17/02/2027"], mapping, now);
    expect("draft" in near).toBe(true);
    const far = ImportService.draft(["Asha Test", "9876543210", "TKR", "18/02/2027"], mapping, now);
    expect(far).toMatchObject({ reason: expect.stringMatching(/more than 60 days away/) });
    expect(ImportService.draft(["Asha Test", "9876543210", "TKR", "05/12/2062"], mapping, now)).toHaveProperty("reason");
  });

  it("makes a row bad when the name has no letters", () => {
    expect(ImportService.draft(["?????", "9876543210", "TKR", "05/12/2026"], mapping)).toMatchObject({ reason: expect.stringMatching(/needs letters/) });
    expect(ImportService.draft(["1234", "9876543210", "TKR", "05/12/2026"], mapping)).toHaveProperty("reason");
    expect(ImportService.draft(["--", "9876543210", "TKR", "05/12/2026"], mapping)).toHaveProperty("reason");
    expect("draft" in ImportService.draft(["லக்ஷ்மி", "9876543210", "TKR", "05/12/2026"], mapping)).toBe(true);
    expect("draft" in ImportService.draft(["A. K. 2nd", "9876543210", "TKR", "05/12/2026"], mapping)).toBe(true);
  });
});
