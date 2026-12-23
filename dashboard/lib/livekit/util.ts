import { LiveKitConstant } from "@/lib/livekit/constant";
import { BadLanguageError, BadRequestError, TokenConfigError } from "@/lib/livekit/error";
import type { LiveKitEnv, TokenLanguage } from "@/lib/livekit/type";

export class TokenUtil {
  static shortId(): string {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  }

  static roomName(): string {
    return `${LiveKitConstant.ROOM_PREFIX}-${TokenUtil.shortId()}`;
  }

  static identity(): string {
    return `${LiveKitConstant.IDENTITY_PREFIX}-${TokenUtil.shortId()}`;
  }

  static dispatchName(): string {
    return process.env[LiveKitConstant.ENV_DISPATCH_NAME]?.trim() || LiveKitConstant.DEFAULT_DISPATCH_NAME;
  }

  static callRoom(callId: string): string {
    return `${LiveKitConstant.CALL_ROOM_PREFIX}-${callId}`;
  }

  static callIdentity(callId: string): string {
    return `${LiveKitConstant.CALL_IDENTITY_PREFIX}-${callId}`;
  }

  static async language(request: Request): Promise<TokenLanguage> {
    const text = await request.text();
    if (!text.trim()) return LiveKitConstant.LANGUAGES[0];
    const body = TokenUtil.parseBody(text);
    const value = body.language ?? LiveKitConstant.LANGUAGES[0];
    const match = LiveKitConstant.LANGUAGES.find((code) => code === value);
    if (!match) throw new BadLanguageError(String(value));
    return match;
  }

  static parseBody(text: string): { language?: unknown } {
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch (error) {
      if (error instanceof SyntaxError) throw new BadRequestError("Body is not valid JSON.");
      throw error;
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new BadRequestError("Body must be a JSON object.");
    }
    return body as { language?: unknown };
  }

  static requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) throw new TokenConfigError(name);
    return value;
  }

  static env(): LiveKitEnv {
    return {
      url: TokenUtil.requireEnv(LiveKitConstant.ENV_URL),
      key: TokenUtil.requireEnv(LiveKitConstant.ENV_KEY),
      secret: TokenUtil.requireEnv(LiveKitConstant.ENV_SECRET),
    };
  }
}

export class RateLimitUtil {
  static visitorKey(request: Request): string {
    const forwarded = request.headers.get(LiveKitConstant.IP_HEADER);
    return forwarded?.split(",")[0].trim() || "local";
  }

  static prune(stamps: number[], now: number, windowMs: number): number[] {
    return stamps.filter((stamp) => now - stamp < windowMs);
  }
}
