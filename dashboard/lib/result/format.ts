import { ResultConstant } from "@/lib/result/constant";
import { ResultLabelRule } from "@/lib/result/label";
import type { CallResult, ResultFacts, ResultLabel, ResultPlanned } from "@/lib/result/type";

export class ResultFormat {
  static staffName(role: string, name: string): string {
    if (role === "nurse") return `Nurse ${name}`;
    if (role === "doctor") return `Dr ${name}`;
    return name;
  }

  static levelName(level: string | null): string | null {
    const known = ResultLabelRule.level(level);
    return known ? ResultConstant.TEXT[known] : null;
  }

  static ashaResult(facts: ResultFacts): string | null {
    if (!facts.staffLevel) return null;
    const asha = ResultConstant.LEVELS.indexOf(facts.ashaLevel ?? "");
    const review = ResultConstant.LEVELS.indexOf(facts.reviewLevel ?? "");
    const worst = Math.max(asha, review);
    return worst < 0 ? "Asha's result: none yet" : `Asha's result: ${ResultConstant.LEVELS[worst]}`;
  }

  static headline(result: CallResult): string {
    if (ResultFormat.isReading(result.label)) return "Asha is reading the call. This usually takes about a minute.";
    if (ResultFormat.isNotReady(result.label)) return "The summary of this call isn't ready.";
    if (result.facts.reviewStatus === "skipped") return "The patient said nothing on this call.";
    if (result.label.kind === "checks_incomplete" || result.label.kind === "not_complete") return ResultConstant.UNSURE;
    return result.headline ?? "No problems mentioned";
  }

  static isReading(label: ResultLabel): boolean {
    return label.kind === "reading" || label.tags.includes(ResultConstant.TEXT.reading);
  }

  static isNotReady(label: ResultLabel): boolean {
    return label.kind === "not_ready" || label.tags.includes(ResultConstant.TEXT.not_ready);
  }

  static notAnswered(answered: string[], planned: ResultPlanned[] = []): string[] {
    const safety = Object.keys(ResultConstant.TOPIC)
      .filter((topic) => !answered.includes(topic))
      .map((topic) => {
        const text = planned.find((item) => item.topic === topic)?.question.trim();
        return text ? `${ResultConstant.TOPIC[topic]}: ${text}` : ResultConstant.TOPIC[topic];
      });
    const others = planned.filter((item) => item.topic === null && item.answered !== true && item.question.trim() !== "").map((item) => item.question.trim());
    return [...safety, ...others];
  }

  static lineId(callId: string, line: number): string {
    return `line-${callId}-${line}`;
  }

  static canRetry(status: string, reviewStatus: string, attempts: number, startedAt: string | null, now: Date): boolean {
    if (status !== "completed" && status !== "failed") return false;
    if (attempts >= ResultConstant.MAX_ATTEMPTS) return false;
    if (reviewStatus === "none" || reviewStatus === "failed") return true;
    return reviewStatus === "running" && startedAt !== null && now.getTime() - new Date(startedAt).getTime() > ResultConstant.STALE_MS;
  }
}
