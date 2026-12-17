import { LiveKitConstant } from "@/lib/livekit/constant";
import { TooManyCallsError } from "@/lib/livekit/error";
import { RateLimitUtil } from "@/lib/livekit/util";

/**
 * Description:
 *   Limits how often tokens are handed out: a few per visitor per window, and a cap for the
 *   whole page per minute. Counts live in memory, so on a host with several instances each
 *   instance counts on its own. Good enough as a guard against a script hammering the route.
 *   The agent's daily limit remains the hard stop.
 */
export class TokenRateLimit {
  static byVisitor = new Map<string, number[]>();
  static recent: number[] = [];

  /**
   * Description:
   *   Records one token request and refuses it when a limit is hit.
   * Args:
   *   request: the incoming request, used to tell visitors apart.
   * Throws:
   *   TooManyCallsError: this visitor or the page has taken too many tokens recently.
   */
  static claim(request: Request): void {
    const now = Date.now();
    const key = RateLimitUtil.visitorKey(request);
    const mine = RateLimitUtil.prune(TokenRateLimit.byVisitor.get(key) ?? [], now, LiveKitConstant.WINDOW_MS);
    const all = RateLimitUtil.prune(TokenRateLimit.recent, now, LiveKitConstant.MINUTE_MS);
    if (mine.length >= LiveKitConstant.TOKENS_PER_WINDOW || all.length >= LiveKitConstant.TOKENS_PER_MINUTE) {
      throw new TooManyCallsError();
    }
    mine.push(now);
    all.push(now);
    TokenRateLimit.byVisitor.set(key, mine);
    TokenRateLimit.recent = all;
  }
}
