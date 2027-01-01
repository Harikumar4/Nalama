import { GuideConstant } from "@/lib/guide/constant";
import type { GuideState } from "@/lib/guide/type";

export class GuideUtil {
  static words(text: string): string[] {
    return text.split(/\s+/).filter((word) => word.length > 0);
  }

  static sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  static groups<T>(items: T[], size: number): T[][] {
    const out: T[][] = [];
    for (let at = 0; at < items.length; at += size) out.push(items.slice(at, at + size));
    return out;
  }

  static state(status: string, startedAt: string, now: number): GuideState {
    if (status === "ready" || status === "failed") return status;
    return now - new Date(startedAt).getTime() > GuideConstant.STUCK_MS ? "stuck" : "processing";
  }
}
