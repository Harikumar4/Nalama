import { GuideConstant } from "@/lib/guide/constant";
import { EmbedConfigError, EmbedError } from "@/lib/guide/error";
import { GuideUtil } from "@/lib/guide/util";
import { SupabaseConstant } from "@/lib/supabase/constant";

export type EmbedSend = (url: string, init: RequestInit) => Promise<Response>;

export type EmbedWait = (ms: number) => Promise<void>;

export class EmbedClient {
  constructor(
    private readonly url: string,
    private readonly key: string,
    private readonly send: EmbedSend = (url, init) => fetch(url, init),
    private readonly wait: EmbedWait = GuideUtil.sleep,
  ) {}

  static fromEnv(): EmbedClient {
    const url = process.env[SupabaseConstant.ENV_URL];
    const key = process.env[SupabaseConstant.ENV_SECRET_KEY];
    if (!url) throw new EmbedConfigError(SupabaseConstant.ENV_URL);
    if (!key) throw new EmbedConfigError(SupabaseConstant.ENV_SECRET_KEY);
    return new EmbedClient(`${url.replace(/\/+$/, "")}${GuideConstant.EMBED_PATH}`, key);
  }

  async vectors(texts: string[]): Promise<number[][]> {
    const out: number[][] = [];
    for (const together of GuideUtil.groups(GuideUtil.groups(texts, GuideConstant.EMBED_BATCH), GuideConstant.EMBED_TOGETHER)) {
      const done = await Promise.all(together.map((batch) => this.batch(batch, 1)));
      out.push(...done.flat());
    }
    return out;
  }

  async batch(texts: string[], attempt: number): Promise<number[][]> {
    try {
      return await this.once(texts);
    } catch (error) {
      if (!(error instanceof EmbedError) || !error.retry || attempt >= GuideConstant.EMBED_TRIES) throw error;
      console.warn("[EmbedClient.batch] batch failed, trying again | try=%s reason=%s", attempt, error.message);
      await this.wait(GuideConstant.EMBED_WAIT_MS * attempt);
      return this.batch(texts, attempt + 1);
    }
  }

  async once(texts: string[]): Promise<number[][]> {
    const response = await this.post(texts);
    if (!response.ok) throw new EmbedError(`status ${response.status}`, response.status >= 500 || response.status === 429 || response.status === 408);
    const body = await response.json().catch(() => null);
    const vectors: unknown = typeof body === "object" && body !== null ? (body as Record<string, unknown>).vectors : null;
    if (!Array.isArray(vectors) || vectors.length !== texts.length) throw new EmbedError("unexpected reply", true);
    return vectors.map((vector) => EmbedClient.vector(vector));
  }

  async post(texts: string[]): Promise<Response> {
    try {
      return await this.send(this.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: this.key },
        body: JSON.stringify({ texts }),
        signal: AbortSignal.timeout(GuideConstant.EMBED_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof TypeError || error instanceof DOMException) throw new EmbedError(error.name, true);
      throw error;
    }
  }

  static vector(value: unknown): number[] {
    if (!Array.isArray(value) || value.length !== GuideConstant.VECTOR_SIZE || !value.every((item) => typeof item === "number" && Number.isFinite(item))) {
      throw new EmbedError("unexpected vector", true);
    }
    return value.map((item: number) => Number(item.toFixed(GuideConstant.VECTOR_DIGITS)));
  }
}
