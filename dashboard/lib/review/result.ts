import { ReviewConstant } from "@/lib/review/constant";
import { QuoteChecker } from "@/lib/review/quote";
import type { ReviewAnswer, ReviewLevel, ReviewLine, ReviewPlanned, ReviewProblem, ReviewQuestion, ReviewResult } from "@/lib/review/type";

export class ReviewResultBuilder {
  static build(answer: ReviewAnswer, lines: ReviewLine[], planned: ReviewPlanned[] = []): ReviewResult {
    const limit = ReviewConstant.LIMIT;
    const problems = answer.problems.slice(0, limit.problems).map((problem, index): ReviewProblem => {
      const line = QuoteChecker.find(problem.quote, problem.line, lines);
      return {
        position: index + 1,
        symptom: ReviewResultBuilder.cap(problem.symptom, limit.symptom),
        level: problem.level,
        reason: ReviewResultBuilder.cap(problem.reason, limit.reason),
        line,
        quote: ReviewResultBuilder.cap(problem.quote, limit.quote),
        quote_english: problem.quote_english === null ? null : ReviewResultBuilder.cap(problem.quote_english, limit.quote),
        quote_found: line !== null,
        ask_next: problem.level === "green" || problem.ask_next === null ? null : ReviewResultBuilder.cap(problem.ask_next, limit.askNext),
      };
    });
    const questions = answer.patient_questions.slice(0, limit.questions).map((question, index): ReviewQuestion => ({
      position: index + 1,
      question: ReviewResultBuilder.cap(question.question, limit.question),
      line: QuoteChecker.find(question.quote, question.line, lines),
      quote: ReviewResultBuilder.cap(question.quote, limit.quote),
    }));
    return {
      model: ReviewConstant.MODEL,
      prompt: ReviewConstant.PROMPT,
      level: ReviewResultBuilder.level(answer.problems.map((problem) => problem.level)),
      headline: problems.length === 0 ? ReviewConstant.NO_PROBLEMS : ReviewResultBuilder.cap(answer.headline, limit.headline),
      summary: ReviewResultBuilder.cap(answer.summary, limit.summary),
      said_goodbye: answer.said_goodbye,
      problems,
      safety: ReviewConstant.TOPICS.map((topic) => ({ topic, answered: answer.safety[topic] })),
      patient_questions: questions,
      ...(planned.length > 0 ? { planned: planned.map((item) => ({ position: item.position, answered: answer.planned.some((row) => row.position === item.position && row.answered) })) } : {}),
    };
  }

  static level(levels: ReviewLevel[]): ReviewLevel {
    return ReviewConstant.LEVELS[Math.max(0, ...levels.map((level) => ReviewConstant.LEVELS.indexOf(level)))];
  }

  static cap(text: string, length: number): string {
    const clean = text.trim();
    return clean.length > length ? clean.slice(0, length) : clean;
  }
}
