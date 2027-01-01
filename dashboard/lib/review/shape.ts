import { ReviewConstant } from "@/lib/review/constant";
import { ReviewAnswerError, ReviewReplyError } from "@/lib/review/error";
import type { ReviewAnswer, ReviewAnswerProblem, ReviewAnswerQuestion, ReviewCall, ReviewClaim, ReviewLevel, ReviewLine, ReviewPlanned, ReviewPlannedAnswer, ReviewTopic } from "@/lib/review/type";

type Fields = Record<string, unknown>;

export class ReviewShape {
  static answer(value: unknown): ReviewAnswer {
    const body = ReviewShape.fields(value);
    const safety = ReviewShape.fields(body.safety);
    if (!Array.isArray(body.problems) || !Array.isArray(body.patient_questions)) throw new ReviewAnswerError("a list is missing");
    if (typeof body.said_goodbye !== "boolean") throw new ReviewAnswerError("said_goodbye is missing");
    return {
      problems: body.problems.map((item) => ReviewShape.problem(item)),
      safety: Object.fromEntries(ReviewConstant.TOPICS.map((topic) => [topic, safety[topic] === true])) as Record<ReviewTopic, boolean>,
      patient_questions: body.patient_questions.map((item) => ReviewShape.question(item)),
      planned: ReviewShape.planned(body.planned),
      said_goodbye: body.said_goodbye,
      headline: ReviewShape.text(body.headline),
      summary: ReviewShape.text(body.summary),
    };
  }

  static problem(value: unknown): ReviewAnswerProblem {
    const item = ReviewShape.fields(value);
    if (!ReviewConstant.LEVELS.includes(item.level as ReviewLevel)) throw new ReviewAnswerError("a level is unknown");
    return {
      symptom: ReviewShape.text(item.symptom),
      level: item.level as ReviewLevel,
      reason: ReviewShape.text(item.reason),
      line: ReviewShape.whole(item.line),
      quote: ReviewShape.text(item.quote),
      quote_english: item.quote_english === null ? null : ReviewShape.text(item.quote_english),
      ask_next: item.ask_next === null ? null : ReviewShape.text(item.ask_next),
    };
  }

  static question(value: unknown): ReviewAnswerQuestion {
    const item = ReviewShape.fields(value);
    return { question: ReviewShape.text(item.question), line: ReviewShape.whole(item.line), quote: ReviewShape.text(item.quote) };
  }

  static planned(value: unknown): ReviewPlannedAnswer[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) => {
      const row = typeof item === "object" && item !== null ? (item as Fields) : {};
      return typeof row.position === "number" && Number.isInteger(row.position) ? [{ position: row.position, answered: row.answered === true }] : [];
    });
  }

  static questions(value: unknown): ReviewPlanned[] {
    if (!Array.isArray(value)) return [];
    return value
      .flatMap((item) => {
        const row = typeof item === "object" && item !== null ? (item as Fields) : {};
        return typeof row.position === "number" && Number.isInteger(row.position) && typeof row.question === "string" && row.question.trim() !== "" ? [{ position: row.position, question: row.question }] : [];
      })
      .slice(0, ReviewConstant.LIMIT.planned);
  }

  static fields(value: unknown): Fields {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new ReviewAnswerError("an object is missing");
    return value as Fields;
  }

  static text(value: unknown): string {
    if (typeof value !== "string") throw new ReviewAnswerError("a text is missing");
    return value;
  }

  static whole(value: unknown): number {
    if (typeof value !== "number" || !Number.isInteger(value)) throw new ReviewAnswerError("a line number is missing");
    return value;
  }

  static claim(value: unknown): ReviewClaim {
    if (typeof value !== "object" || value === null) throw new ReviewReplyError("claim");
    const body = value as Fields;
    if (body.status === "skipped" || body.status === "refused") return { status: body.status };
    if (body.status !== "claimed" || typeof body.attempt !== "number" || typeof body.call !== "object" || body.call === null || !Array.isArray(body.lines)) throw new ReviewReplyError("claim");
    return { status: "claimed", attempt: body.attempt, call: body.call as ReviewCall, lines: body.lines as ReviewLine[], questions: ReviewShape.questions(body.questions) };
  }
}
