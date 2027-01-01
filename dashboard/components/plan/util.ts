import { PlanScreen } from "@/components/plan/constant";
import type { PlanQuestion } from "@/lib/plan/type";

export class PlanScreenUtil {
  static tag(question: PlanQuestion): string {
    if (question.state === "added") return PlanScreen.TAG.staff;
    if (question.source !== "document" || !question.fileName) return PlanScreen.TAG[question.source];
    const name = question.fileName.replace(/\.[a-z0-9]+$/i, "");
    return question.page === null ? name : `${name}, page ${question.page}`;
  }

  static isSafety(question: PlanQuestion): boolean {
    return question.topic !== null;
  }

  static long(count: number): string {
    return `This will be a long call: ${count} questions.`;
  }

  static blocked(lacking: string[]): string {
    return `No call will be made until ${lacking.join(" and ")} ${lacking.length === 1 ? "is" : "are"} attached.`;
  }
}
