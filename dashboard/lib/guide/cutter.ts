import { GuideConstant } from "@/lib/guide/constant";
import type { GuidePage, GuidePassage } from "@/lib/guide/type";
import { GuideUtil } from "@/lib/guide/util";

export class GuideCutter {
  static title(fileName: string): string {
    return fileName.replace(/\.(pdf|docx)$/i, "").replace(/\s+/g, " ").trim().slice(0, GuideConstant.MAX_NAME_CHARS).trim();
  }

  static isHeading(line: string, before: string, next: string): boolean {
    if (!next || /^[a-z]/.test(next)) return false;
    if (line.length > GuideConstant.HEADING_CHARS || GuideUtil.words(line).length > GuideConstant.HEADING_WORDS) return false;
    if (!/^[A-Z0-9]/.test(line) || /[.,;:!?]$/.test(line) || !/[A-Za-z]{3}/.test(line)) return false;
    return before === "" || GuideConstant.SENTENCE_END.test(before);
  }

  static withoutRepeats(pages: GuidePage[]): GuidePage[] {
    if (pages.length < GuideConstant.REPEAT_MIN_PAGES) return pages;
    const key = (line: string) => line.replace(/\d+/g, "#").trim();
    const seen = new Map<string, number>();
    for (const page of pages) for (const line of new Set(page.lines.map(key))) seen.set(line, (seen.get(line) ?? 0) + 1);
    const repeated = (line: string) => (seen.get(key(line)) ?? 0) / pages.length >= GuideConstant.REPEAT_SHARE;
    return pages.map((page) => ({ ...page, lines: page.lines.filter((line) => !repeated(line)) }));
  }

  static sentences(units: string[]): string[] {
    return units.flatMap((unit) => unit.split(GuideConstant.SENTENCE_BREAK)).map((sentence) => sentence.trim()).filter((sentence) => sentence.length > 0);
  }

  static pieces(sentence: string, words: number, chars: number): string[] {
    const out: string[] = [];
    let now: string[] = [];
    for (const word of GuideUtil.words(sentence).flatMap((item) => (item.length > chars ? (item.match(new RegExp(`.{1,${chars}}`, "g")) ?? []) : [item]))) {
      if (now.length > 0 && (now.length >= words || now.join(" ").length + 1 + word.length > chars)) {
        out.push(now.join(" "));
        now = [];
      }
      now.push(word);
    }
    if (now.length > 0) out.push(now.join(" "));
    return out;
  }

  static pack(title: string, heading: string, page: number | null, sentences: string[]): GuidePassage[] {
    const prefix = heading ? `${title} | ${heading}` : title;
    const words = Math.max(GuideConstant.TARGET_WORDS - GuideUtil.words(prefix).length, 1);
    const chars = GuideConstant.MAX_CHARS - prefix.length - 1;
    const fitting = sentences.flatMap((sentence) => (GuideUtil.words(sentence).length > words || sentence.length > chars ? GuideCutter.pieces(sentence, words, chars) : [sentence]));
    const out: GuidePassage[] = [];
    let now: string[] = [];
    let count = 0;
    const flush = () => {
      if (now.length > 0) out.push({ page, heading, content: `${prefix}\n${now.join(" ")}` });
      now = [];
      count = 0;
    };
    for (const sentence of fitting) {
      const size = GuideUtil.words(sentence).length;
      if (now.length > 0 && (count + size > words || now.join(" ").length + 1 + sentence.length > chars)) flush();
      now.push(sentence);
      count += size;
    }
    flush();
    return out;
  }

  static cut(fileName: string, pages: GuidePage[]): GuidePassage[] {
    const title = GuideCutter.title(fileName);
    const out: GuidePassage[] = [];
    let heading = "";
    let bare = false;
    for (const page of GuideCutter.withoutRepeats(pages)) {
      let units: string[] = [];
      const flush = () => {
        out.push(...GuideCutter.pack(title, heading, page.page, GuideCutter.sentences(units)));
        units = [];
      };
      const lines = page.lines.map((raw) => raw.replace(/\s+/g, " ").trim()).filter((line) => line.length > 0);
      for (const [index, line] of lines.entries()) {
        const last = units[units.length - 1] ?? "";
        if (!bare && GuideCutter.isHeading(line, last, lines[index + 1] ?? "")) {
          flush();
          heading = line.slice(0, GuideConstant.HEADING_CHARS);
          bare = true;
          continue;
        }
        bare = false;
        if (!page.wrapped || units.length === 0 || GuideConstant.BULLET.test(line)) units.push(line.replace(GuideConstant.BULLET, ""));
        else units[units.length - 1] = `${last} ${line}`;
      }
      flush();
    }
    return out;
  }
}
