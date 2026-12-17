import { LiveKitConstant } from "@/lib/livekit/constant";
import { BadLanguageError, BadRequestError, TokenConfigError } from "@/lib/livekit/error";
import type { LiveKitEnv, TokenLanguage } from "@/lib/livekit/type";

/**
 * Description:
 *   Small helpers for issuing tokens.
 */
export class TokenUtil {
  /**
   * Description:
   *   A short random id for room and participant names.
   * Returns:
   *   Eight url-safe characters.
   */
  static shortId(): string {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  }

  /**
   * Description:
   *   A fresh room name for one web call.
   * Returns:
   *   The room name.
   */
  static roomName(): string {
    return `${LiveKitConstant.ROOM_PREFIX}-${TokenUtil.shortId()}`;
  }

  /**
   * Description:
   *   A fresh identity for the visitor.
   * Returns:
   *   The participant identity.
   */
  static identity(): string {
    return `${LiveKitConstant.IDENTITY_PREFIX}-${TokenUtil.shortId()}`;
  }

  /**
   * Description:
   *   Reads the requested language from the request body. No body, or no language in it,
   *   means English.
   * Args:
   *   request: the incoming request.
   * Returns:
   *   A supported language code.
   * Throws:
   *   BadRequestError: the body isn't a JSON object.
   *   BadLanguageError: the body names a language the route doesn't offer.
   */
  static async language(request: Request): Promise<TokenLanguage> {
    const text = await request.text();
    if (!text.trim()) return LiveKitConstant.LANGUAGES[0];
    const body = TokenUtil.parseBody(text);
    const value = body.language ?? LiveKitConstant.LANGUAGES[0];
    const match = LiveKitConstant.LANGUAGES.find((code) => code === value);
    if (!match) throw new BadLanguageError(String(value));
    return match;
  }

  /**
   * Description:
   *   Parses a request body as a JSON object.
   * Args:
   *   text: the raw body.
   * Returns:
   *   The parsed object.
   * Throws:
   *   BadRequestError: the text isn't JSON, or the JSON isn't an object.
   */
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

  /**
   * Description:
   *   Reads one required variable from the environment.
   * Args:
   *   name: the variable's name.
   * Returns:
   *   Its value.
   * Throws:
   *   TokenConfigError: the variable is missing or empty.
   */
  static requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) throw new TokenConfigError(name);
    return value;
  }

  /**
   * Description:
   *   Reads the LiveKit connection values from the environment.
   * Returns:
   *   The url, key and secret.
   * Throws:
   *   TokenConfigError: one of them is missing.
   */
  static env(): LiveKitEnv {
    return {
      url: TokenUtil.requireEnv(LiveKitConstant.ENV_URL),
      key: TokenUtil.requireEnv(LiveKitConstant.ENV_KEY),
      secret: TokenUtil.requireEnv(LiveKitConstant.ENV_SECRET),
    };
  }
}

/**
 * Description:
 *   Helpers for the token rate limit.
 */
export class RateLimitUtil {
  /**
   * Description:
   *   Who is asking: the first address in the forwarded-for header, or "local" when there is
   *   none, as on a dev server.
   * Args:
   *   request: the incoming request.
   * Returns:
   *   A key for the visitor.
   */
  static visitorKey(request: Request): string {
    const forwarded = request.headers.get(LiveKitConstant.IP_HEADER);
    return forwarded?.split(",")[0].trim() || "local";
  }

  /**
   * Description:
   *   Drops timestamps older than the window.
   * Args:
   *   stamps: when tokens were issued.
   *   now: the current time in milliseconds.
   *   windowMs: how far back counts.
   * Returns:
   *   The timestamps still inside the window.
   */
  static prune(stamps: number[], now: number, windowMs: number): number[] {
    return stamps.filter((stamp) => now - stamp < windowMs);
  }
}
