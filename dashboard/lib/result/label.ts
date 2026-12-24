import { ResultConstant } from "@/lib/result/constant";
import type { ResultFacts, ResultKind, ResultLabel } from "@/lib/result/type";

export class ResultLabelRule {
  static label(facts: ResultFacts, now: Date): ResultLabel | null {
    if (!facts.answeredAt || (facts.status !== "completed" && facts.status !== "failed")) return null;
    const waiting = ResultLabelRule.waiting(facts, now);
    const staff = ResultLabelRule.level(facts.staffLevel);
    if (staff) return ResultLabelRule.build(staff, [`Changed by ${facts.staffName ?? "staff"}`, ...ResultLabelRule.waitingTag(waiting)]);
    const level = ResultLabelRule.level(facts.level);
    if (waiting) return level ? ResultLabelRule.build(level, [...ResultLabelRule.raised(facts), ResultConstant.TEXT[waiting]]) : ResultLabelRule.build(waiting, []);
    const gap = ResultLabelRule.gap(facts);
    if (level === "red" || level === "yellow") return ResultLabelRule.build(level, [...ResultLabelRule.raised(facts), ...(gap ? [ResultConstant.TEXT[gap]] : [])]);
    if (gap) return ResultLabelRule.build(gap, []);
    return level ? ResultLabelRule.build(level, []) : ResultLabelRule.build("not_ready", []);
  }

  static waiting(facts: ResultFacts, now: Date): "reading" | "not_ready" | null {
    if (facts.reviewStatus === "ready" || facts.reviewStatus === "skipped") return null;
    if (facts.reviewStatus === "running") return ResultLabelRule.within(facts.reviewStartedAt, ResultConstant.RUNNING_MS, now) ? "reading" : "not_ready";
    if (facts.reviewStatus === "none") return ResultLabelRule.within(facts.endedAt, ResultConstant.NOT_STARTED_MS, now) ? "reading" : "not_ready";
    return "not_ready";
  }

  static gap(facts: ResultFacts): "checks_incomplete" | "not_complete" | null {
    if (facts.reviewStatus === "skipped") return "not_complete";
    const full = ResultConstant.FULL_ENDINGS.includes(facts.endReason ?? "");
    if (facts.safetyAnswered >= ResultConstant.SAFETY_COUNT && (full || facts.saidGoodbye === true)) return null;
    return full ? "checks_incomplete" : "not_complete";
  }

  static raised(facts: ResultFacts): string[] {
    const asha = ResultConstant.LEVELS.indexOf(facts.ashaLevel ?? "");
    const review = ResultConstant.LEVELS.indexOf(facts.reviewLevel ?? "");
    return asha >= 0 && review > asha ? [ResultConstant.RAISED] : [];
  }

  static waitingTag(waiting: ResultKind | null): string[] {
    return waiting ? [ResultConstant.TEXT[waiting]] : [];
  }

  static within(since: string | null, limitMs: number, now: Date): boolean {
    if (!since) return false;
    return now.getTime() - new Date(since).getTime() <= limitMs;
  }

  static level(value: string | null): "red" | "yellow" | "green" | null {
    return value === "red" || value === "yellow" || value === "green" ? value : null;
  }

  static build(kind: ResultKind, tags: string[]): ResultLabel {
    return { kind, text: ResultConstant.TEXT[kind], tags };
  }
}
