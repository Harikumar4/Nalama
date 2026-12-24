import { ReviewClient } from "@/lib/review/client";
import { ReviewConstant } from "@/lib/review/constant";
import { ReviewAnswerError, ReviewConfigError, ReviewModelError } from "@/lib/review/error";
import { ReviewResultBuilder } from "@/lib/review/result";
import { ReviewStore } from "@/lib/review/store";
import type { ReviewAnswer, ReviewCall, ReviewLine, ReviewResult, ReviewStatus } from "@/lib/review/type";

export type ReviewReader = Pick<ReviewClient, "answer">;

export type ReviewSaver = Pick<ReviewStore, "claim" | "save" | "fail">;

export class ReviewService {
  static async read(call: ReviewCall, lines: ReviewLine[], reader: ReviewReader = ReviewClient.fromEnv()): Promise<ReviewResult> {
    return ReviewResultBuilder.build(await ReviewService.ask(call, lines, reader, 1), lines);
  }

  static async ask(call: ReviewCall, lines: ReviewLine[], reader: ReviewReader, attempt: number): Promise<ReviewAnswer> {
    try {
      return await reader.answer(call, lines);
    } catch (error) {
      if (!(error instanceof ReviewAnswerError) || attempt >= ReviewConstant.TRIES) throw error;
      console.warn("[ReviewService.ask] answer unusable, trying again | try=%s reason=%s", attempt, error.message);
      return ReviewService.ask(call, lines, reader, attempt + 1);
    }
  }

  static async run(callId: string, store: ReviewSaver = ReviewStore.admin(), reader?: ReviewReader): Promise<ReviewStatus> {
    const claim = await store.claim(callId);
    if (claim.status !== "claimed") return ReviewService.done(callId, claim.status);
    try {
      const result = await ReviewService.read(claim.call, claim.lines, reader);
      const saved = await store.save(callId, claim.attempt, result);
      return ReviewService.done(callId, saved ? "ready" : "refused");
    } catch (error) {
      if (!(error instanceof ReviewAnswerError) && !(error instanceof ReviewModelError) && !(error instanceof ReviewConfigError)) throw error;
      console.error("[ReviewService.run] review failed | callId=%s attempt=%s reason=%s", callId, claim.attempt, error.message);
      await store.fail(callId, claim.attempt);
      return ReviewService.done(callId, "failed");
    }
  }

  static done(callId: string, status: ReviewStatus): ReviewStatus {
    console.info("[ReviewService.run] review done | callId=%s status=%s", callId, status);
    return status;
  }
}
