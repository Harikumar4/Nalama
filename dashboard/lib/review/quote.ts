import type { ReviewLine } from "@/lib/review/type";

export class QuoteChecker {
  static normalise(text: string): string {
    return text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\p{Cf}/gu, "")
      .replace(/[\p{P}\p{S}]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  static find(quote: string, line: number, lines: ReviewLine[]): number | null {
    const wanted = QuoteChecker.normalise(quote);
    if (!wanted) return null;
    const patient = lines.filter((item) => item.speaker === "patient");
    const ordered = [...patient.filter((item) => item.position === line), ...patient.filter((item) => item.position !== line)];
    const found = ordered.find((item) => QuoteChecker.normalise(item.text).includes(wanted));
    return found ? found.position : null;
  }
}
