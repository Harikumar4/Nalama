import { PatientConstant } from "@/lib/patient/constant";
import type { FieldKey, Mapping } from "@/lib/patient/type";

export class HeadingUtil {
  static exactIndex: Map<string, FieldKey> | null = null;

  static compact(heading: string): string {
    return heading.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]/gu, "");
  }

  static words(heading: string): string[] {
    return heading.toLowerCase().normalize("NFC").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  }

  static index(): Map<string, FieldKey> {
    if (HeadingUtil.exactIndex) return HeadingUtil.exactIndex;
    const index = new Map<string, FieldKey>();
    for (const field of PatientConstant.FIELDS) {
      for (const alias of field.aliases) {
        const key = HeadingUtil.compact(alias);
        if (!index.has(key)) index.set(key, field.key);
      }
    }
    HeadingUtil.exactIndex = index;
    return index;
  }

  static exact(heading: string): FieldKey | null {
    const key = HeadingUtil.compact(heading);
    return key ? (HeadingUtil.index().get(key) ?? null) : null;
  }

  static loose(heading: string): FieldKey | null {
    const words = HeadingUtil.words(heading);
    let best: { key: FieldKey; size: number } | null = null;
    for (const field of PatientConstant.FIELDS) {
      for (const alias of field.aliases) {
        const aliasWords = HeadingUtil.words(alias);
        if (aliasWords.length === 0 || words.length > aliasWords.length + 1 || words.length <= aliasWords.length) continue;
        const at = words.findIndex((_, i) => aliasWords.every((word, j) => words[i + j] === word));
        if (at < 0) continue;
        const extra = words.filter((_, i) => i < at || i >= at + aliasWords.length);
        if (extra.every((word) => PatientConstant.HEADING_EXTRA_WORDS.includes(word)) && (!best || aliasWords.length > best.size)) {
          best = { key: field.key, size: aliasWords.length };
        }
      }
    }
    return best?.key ?? null;
  }

  static fieldFor(heading: string): FieldKey | null {
    return HeadingUtil.exact(heading) ?? HeadingUtil.loose(heading);
  }

  static score(headings: string[]): number {
    return new Set(headings.map((heading) => HeadingUtil.fieldFor(heading)).filter((key) => key !== null)).size;
  }

  static join(top: string, sub: string): string {
    const upper = top.trim();
    const lower = sub.trim();
    if (!upper || !lower) return upper || lower;
    for (const candidate of [`${upper} ${lower}`, lower, upper]) {
      if (HeadingUtil.fieldFor(candidate)) return candidate;
    }
    return `${upper} ${lower}`;
  }

  static guess(headers: string[]): Mapping {
    const taken = new Set<number>();
    const mapping: Mapping = {};
    const exact = headers.map((heading) => HeadingUtil.exact(heading));
    for (const field of PatientConstant.FIELDS) {
      const at = exact.findIndex((key, i) => key === field.key && !taken.has(i));
      mapping[field.key] = at >= 0 ? at : null;
      if (at >= 0) taken.add(at);
    }
    const loose = headers.map((heading) => HeadingUtil.loose(heading));
    for (const field of PatientConstant.FIELDS) {
      if (mapping[field.key] !== null) continue;
      const at = loose.findIndex((key, i) => key === field.key && !taken.has(i) && exact[i] === null);
      if (at >= 0) {
        mapping[field.key] = at;
        taken.add(at);
      }
    }
    return mapping;
  }
}
