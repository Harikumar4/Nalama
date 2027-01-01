import { describe, expect, it } from "vitest";
import { GuideConstant } from "@/lib/guide/constant";
import { GuideCutter } from "@/lib/guide/cutter";
import { GuideReader } from "@/lib/guide/reader";
import type { GuidePage } from "@/lib/guide/type";
import { GuideUtil } from "@/lib/guide/util";
import { SampleFile } from "@/lib/test/sample";

const sentence = (n: number) => `Sentence number ${n} tells the patient to keep the knee raised and to walk a little more each day.`;
const many = (from: number, count: number) => Array.from({ length: count }, (_, index) => sentence(from + index));
const body = (content: string) => content.slice(content.indexOf("\n") + 1);
const wrapped = (lines: string[], page = 1): GuidePage => ({ page, wrapped: true, lines });

describe("cutting a guide into passages", () => {
  it("keeps the page number of every passage and starts each with the file name and nearest heading", () => {
    const pages = [wrapped(["Wound care", ...many(1, 5)], 1), wrapped([...many(6, 5), "Pain relief", ...many(11, 5)], 2)];
    const passages = GuideCutter.cut("Knee guide.pdf", pages);
    expect(passages.map((passage) => passage.page)).toEqual([1, 2, 2]);
    expect(passages.map((passage) => passage.content.split("\n")[0])).toEqual(["Knee guide | Wound care", "Knee guide | Wound care", "Knee guide | Pain relief"]);
    expect(body(passages[2].content)).toBe(many(11, 5).join(" "));
  });

  it("never cuts a sentence, even when it wraps over lines or sits in a bullet", () => {
    const all = many(1, 60);
    const lines = all.flatMap((text, index) => {
      const words = text.split(" ");
      return [`${index % 7 === 0 ? "• " : ""}${words.slice(0, 8).join(" ")}`, words.slice(8).join(" ")];
    });
    const passages = GuideCutter.cut("guide.pdf", [wrapped(lines)]);
    expect(passages.length).toBeGreaterThan(3);
    for (const passage of passages) expect(body(passage.content)).toMatch(/^Sentence number \d+ .*each day\.$/);
    const found = passages.flatMap((passage) => body(passage.content).match(/Sentence number \d+ [^.]*\./g) ?? []);
    expect(found).toEqual(all);
  });

  it("keeps every passage under the size limit, and splits text that has no sentence end only as a last resort", () => {
    const endless = Array.from({ length: 900 }, (_, index) => `word${index}`).join(" ");
    const passages = GuideCutter.cut(`${"long name ".repeat(30)}.pdf`, [wrapped([...many(1, 80), endless, "x".repeat(5000)])]);
    for (const passage of passages) {
      expect(passage.content.length).toBeLessThanOrEqual(GuideConstant.MAX_CHARS);
      expect(GuideUtil.words(passage.content).length).toBeLessThanOrEqual(GuideConstant.TARGET_WORDS);
    }
    expect(passages.map((passage) => body(passage.content)).join(" ")).toContain("word899");
    expect(passages[0].content.split("\n")[0].length).toBeLessThanOrEqual(GuideConstant.MAX_NAME_CHARS);
  });

  it("drops a line that repeats on most pages, such as a running header with the page number", () => {
    const pages = [1, 2, 3, 4].map((page) => wrapped([`City Hospital | Knee handbook Page ${page}`, `${["Wound", "Pain", "Fever", "Walking"][page - 1]} care is what this page is about, so read it slowly.`], page));
    const passages = GuideCutter.cut("guide.pdf", pages);
    expect(passages).toHaveLength(4);
    expect(passages.some((passage) => passage.content.includes("City Hospital"))).toBe(false);
  });

  it("keeps every row of a table of short lines under the heading above it", () => {
    const rows = ["When Aim for", "Before breakfast 90 to 140", "Two hours after a meal Below 180", "At bedtime Above 100"];
    const passages = GuideCutter.cut("guide.pdf", [wrapped(["Checking your sugar", ...rows, "Ask a family member to help."])]);
    expect(passages).toHaveLength(1);
    expect(passages[0]).toMatchObject({ heading: "Checking your sugar" });
    for (const row of rows) expect(passages[0].content).toContain(row);
  });

  it("does not take a short line in the middle of a sentence for a heading", () => {
    const passages = GuideCutter.cut("guide.pdf", [wrapped(["Call the nurse if the wound is red and", "warm or swollen", "or if you have a fever."])]);
    expect(passages).toHaveLength(1);
    expect(body(passages[0].content)).toBe("Call the nurse if the wound is red and warm or swollen or if you have a fever.");
  });
});

describe("reading a file by page", () => {
  it("reads a PDF one page at a time", async () => {
    const pages = await GuideReader.pages(SampleFile.pdf([SampleFile.ENGLISH, "The second page is about pain relief at home. Take the tablets with food."]), "pdf");
    expect(pages.map((page) => page.page)).toEqual([1, 2]);
    const passages = GuideCutter.cut("two.pdf", pages);
    expect(passages[passages.length - 1]).toMatchObject({ page: 2 });
    expect(passages[passages.length - 1].content).toContain("pain relief");
  });

  it("reads a Word file by paragraph, with no page numbers and whole sentences", async () => {
    const pages = await GuideReader.pages(await SampleFile.docx(SampleFile.ENGLISH.repeat(3)), "docx");
    const passages = GuideCutter.cut("word guide.docx", pages);
    expect(passages.length).toBeGreaterThan(1);
    for (const passage of passages) {
      expect(passage.page).toBeNull();
      expect(passage.content.startsWith("word guide\n")).toBe(true);
      expect(body(passage.content)).toMatch(/^[A-Z].*\.$/);
      expect(GuideUtil.words(passage.content).length).toBeLessThanOrEqual(GuideConstant.TARGET_WORDS);
    }
  });
});
