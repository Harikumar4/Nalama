import { LiveKitConstant } from "@/lib/livekit/constant";
import { TooManyCallsError } from "@/lib/livekit/error";
import { RateLimitUtil } from "@/lib/livekit/util";

export class TokenRateLimit {
  static byVisitor = new Map<string, number[]>();
  static recent: number[] = [];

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
