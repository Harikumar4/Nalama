import Anthropic from "@anthropic-ai/sdk";
import { PlanConstant } from "@/lib/plan/constant";
import { PlanAnswerError, PlanConfigError, PlanModelError } from "@/lib/plan/error";
import { PlanPrompt } from "@/lib/plan/prompt";
import { PlanShape } from "@/lib/plan/shape";
import type { PlanAnswer, PlanMaterial } from "@/lib/plan/type";

export type PlanMessages = { create(body: Anthropic.MessageCreateParamsNonStreaming): PromiseLike<Anthropic.Message> };

export class PlanClient {
  constructor(private readonly messages: PlanMessages) {}

  static fromEnv(): PlanClient {
    const apiKey = process.env[PlanConstant.ENV_API_KEY];
    if (!apiKey) throw new PlanConfigError(PlanConstant.ENV_API_KEY);
    return new PlanClient(new Anthropic({ apiKey, timeout: PlanConstant.TIMEOUT_MS, maxRetries: PlanConstant.SDK_RETRIES }).messages);
  }

  static request(material: PlanMaterial): Anthropic.MessageCreateParamsNonStreaming {
    return {
      model: PlanConstant.MODEL,
      max_tokens: PlanConstant.MAX_TOKENS,
      system: PlanPrompt.SYSTEM,
      messages: [{ role: "user", content: PlanPrompt.user(material) }],
      output_config: { effort: PlanConstant.EFFORT, format: { type: "json_schema", schema: PlanPrompt.SCHEMA } },
    };
  }

  async answer(material: PlanMaterial): Promise<PlanAnswer> {
    const message = await this.send(PlanClient.request(material));
    if (message.stop_reason !== "end_turn") throw new PlanAnswerError(`stop reason ${message.stop_reason}`);
    const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
    return PlanShape.answer(PlanClient.json(text));
  }

  async send(body: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> {
    try {
      return await this.messages.create(body);
    } catch (error) {
      if (error instanceof Anthropic.APIError) throw new PlanModelError(error.name);
      throw error;
    }
  }

  static json(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch (error) {
      if (error instanceof SyntaxError) throw new PlanAnswerError("not JSON");
      throw error;
    }
  }
}
