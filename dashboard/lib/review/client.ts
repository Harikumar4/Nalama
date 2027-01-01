import Anthropic from "@anthropic-ai/sdk";
import { ReviewConstant } from "@/lib/review/constant";
import { ReviewAnswerError, ReviewConfigError, ReviewModelError } from "@/lib/review/error";
import { ReviewPrompt } from "@/lib/review/prompt";
import { ReviewShape } from "@/lib/review/shape";
import type { ReviewAnswer, ReviewCall, ReviewLine, ReviewPlanned } from "@/lib/review/type";

export type ReviewMessages = { create(body: Anthropic.MessageCreateParamsNonStreaming): PromiseLike<Anthropic.Message> };

export class ReviewClient {
  constructor(private readonly messages: ReviewMessages) {}

  static fromEnv(): ReviewClient {
    const apiKey = process.env[ReviewConstant.ENV_API_KEY];
    if (!apiKey) throw new ReviewConfigError(ReviewConstant.ENV_API_KEY);
    return new ReviewClient(new Anthropic({ apiKey, timeout: ReviewConstant.TIMEOUT_MS, maxRetries: ReviewConstant.SDK_RETRIES }).messages);
  }

  static request(call: ReviewCall, lines: ReviewLine[], questions: ReviewPlanned[] = []): Anthropic.MessageCreateParamsNonStreaming {
    return {
      model: ReviewConstant.MODEL,
      max_tokens: ReviewConstant.MAX_TOKENS,
      system: ReviewPrompt.SYSTEM,
      messages: [{ role: "user", content: ReviewPrompt.user(call, lines, questions) }],
      output_config: { effort: ReviewConstant.EFFORT, format: { type: "json_schema", schema: ReviewPrompt.SCHEMA } },
    };
  }

  async answer(call: ReviewCall, lines: ReviewLine[], questions: ReviewPlanned[] = []): Promise<ReviewAnswer> {
    const message = await this.send(ReviewClient.request(call, lines, questions));
    if (message.stop_reason !== "end_turn") throw new ReviewAnswerError(`stop reason ${message.stop_reason}`);
    const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
    return ReviewShape.answer(ReviewClient.json(text));
  }

  async send(body: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> {
    try {
      return await this.messages.create(body);
    } catch (error) {
      if (error instanceof Anthropic.APIError) throw new ReviewModelError(error.name);
      throw error;
    }
  }

  static json(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch (error) {
      if (error instanceof SyntaxError) throw new ReviewAnswerError("not JSON");
      throw error;
    }
  }
}
