import { describe, expect, it } from "vitest";
import { DocumentChecker } from "@/lib/document/checker";
import { DocumentRefusedError } from "@/lib/document/error";
import { SampleFile } from "@/lib/test/sample";

const refused = (promise: Promise<void>, message: RegExp) => expect(promise).rejects.toThrow(message);

describe("files that pass", () => {
  it("accepts an English PDF and an English Word file", async () => {
    await DocumentChecker.check(SampleFile.pdf([SampleFile.ENGLISH]), "pdf");
    await DocumentChecker.check(await SampleFile.docx(SampleFile.ENGLISH), "docx");
  });
});

describe("real medical files with few common words", () => {
  it("accepts medicine lists and bullet-point guides in both formats", async () => {
    for (const text of [SampleFile.MEDICINES, SampleFile.BULLETS]) {
      await DocumentChecker.check(SampleFile.pdf([text.replace(/\n/g, " ")]), "pdf");
      await DocumentChecker.check(await SampleFile.docx(text.replace(/\n/g, " ")), "docx");
    }
  });

  it("accepts a Latin-script file in another language rather than refuse a good file", async () => {
    await DocumentChecker.check(SampleFile.pdf([SampleFile.FRENCH]), "pdf");
  });
});

describe("files that are refused, each with a clear reason", () => {
  it("an empty file", async () => {
    await refused(DocumentChecker.check(new Uint8Array(0), "pdf"), /empty/);
  });

  it("a renamed photo", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    await refused(DocumentChecker.check(png, "pdf"), /isn't a PDF or a Word/);
    await refused(DocumentChecker.check(png, "docx"), /isn't a PDF or a Word/);
  });

  it("a PDF renamed .docx and a Word file renamed .pdf", async () => {
    await refused(DocumentChecker.check(SampleFile.pdf([SampleFile.ENGLISH]), "docx"), /really a PDF/);
    await refused(DocumentChecker.check(await SampleFile.docx(SampleFile.ENGLISH), "pdf"), /really a Word/);
  });

  it("a broken PDF and a broken Word file", async () => {
    await refused(DocumentChecker.check(new TextEncoder().encode("%PDF-1.4\nthis is not really a pdf at all"), "pdf"), /damaged/);
    await refused(DocumentChecker.check(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]), "docx"), /damaged/);
  });

  it("a zip that is not a Word file", async () => {
    await refused(DocumentChecker.check(await SampleFile.plain({ "notes.txt": SampleFile.ENGLISH }), "docx"), /isn't a Word document/);
  });

  it("a password-protected PDF and an old or protected Word file", async () => {
    await refused(DocumentChecker.check(SampleFile.pdf([SampleFile.ENGLISH], true), "pdf"), /password/);
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
    await refused(DocumentChecker.check(ole, "docx"), /password-protected or old-format/);
  });

  it("a photo-only scan with no readable text, in both formats", async () => {
    await refused(DocumentChecker.check(SampleFile.pdf([null, null]), "pdf"), /No readable text/);
    await refused(DocumentChecker.check(await SampleFile.docx(""), "docx"), /No readable text/);
  });

  it("a Word file mostly in a non-Latin script", async () => {
    await refused(DocumentChecker.check(await SampleFile.docx(SampleFile.TAMIL), "docx"), /English/);
  });

  it("a file over 10 MB", async () => {
    const big = new Uint8Array(10 * 1024 * 1024 + 1);
    big.set([0x25, 0x50, 0x44, 0x46, 0x2d]);
    await refused(DocumentChecker.check(big, "pdf"), /bigger than 10 MB/);
  });

  it("a PDF with too many pages", async () => {
    await refused(DocumentChecker.check(SampleFile.pdf(Array.from({ length: 201 }, () => SampleFile.ENGLISH)), "pdf"), /201 pages/);
  });

  it("a small Word file that unpacks to something enormous, without unpacking it", async () => {
    const bomb = await SampleFile.docx(SampleFile.ENGLISH, 60 * 1024 * 1024);
    expect(bomb.length).toBeLessThan(1024 * 1024);
    await refused(DocumentChecker.check(bomb, "docx"), /unpacks to something far too large/);
  });

  it("a Word file whose zip lies about its size is refused quickly, by its real size", async () => {
    const lying = await SampleFile.docxLying(SampleFile.ENGLISH, 200 * 1024 * 1024);
    expect(lying.length).toBeLessThan(1024 * 1024);
    const started = Date.now();
    await refused(DocumentChecker.check(lying, "docx"), /unpacks to something far too large/);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("uses typed errors", async () => {
    await expect(DocumentChecker.check(new Uint8Array(0), "pdf")).rejects.toBeInstanceOf(DocumentRefusedError);
  });
});
