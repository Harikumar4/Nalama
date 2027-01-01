import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@^1";

class EmbedLimit {
  static readonly MAX_TEXTS = 8;
  static readonly MAX_CHARS = 2400;
  static readonly MAX_BODY_BYTES = 32768;
  static readonly MODEL = "gte-small";
}

class EmbedHandler {
  static readonly session = new Supabase.ai.Session(EmbedLimit.MODEL);

  static refuse(status: number, error: string, msg: string): Response {
    return Response.json({ success: false, error, msg }, { status, headers: { "Cache-Control": "no-store" } });
  }

  static texts(body: unknown): string[] | null {
    const texts = typeof body === "object" && body !== null ? (body as Record<string, unknown>).texts : null;
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > EmbedLimit.MAX_TEXTS) return null;
    if (!texts.every((text) => typeof text === "string" && text.trim().length > 0 && text.length <= EmbedLimit.MAX_CHARS)) return null;
    return texts as string[];
  }

  static async body(request: Request): Promise<unknown> {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > EmbedLimit.MAX_BODY_BYTES) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  }

  static async handle(request: Request): Promise<Response> {
    if (request.method !== "POST") return EmbedHandler.refuse(405, "EmbedMethodError", "Send a POST request.");
    if (Number(request.headers.get("content-length") ?? "0") > EmbedLimit.MAX_BODY_BYTES) return EmbedHandler.refuse(413, "EmbedSizeError", "The request is too big.");
    const texts = EmbedHandler.texts(await EmbedHandler.body(request));
    if (!texts) return EmbedHandler.refuse(400, "EmbedInputError", `Send 1 to ${EmbedLimit.MAX_TEXTS} texts of at most ${EmbedLimit.MAX_CHARS} characters each.`);
    const vectors: number[][] = [];
    for (const text of texts) vectors.push((await EmbedHandler.session.run(text, { mean_pool: true, normalize: true })) as number[]);
    return Response.json({ success: true, vectors }, { headers: { "Cache-Control": "no-store" } });
  }
}

export default {
  fetch: withSupabase({ auth: "secret" }, (request: Request) => EmbedHandler.handle(request)),
};
