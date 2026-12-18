import type { Mood } from "@/lib/asha/type";
import { HeroConstant } from "@/lib/hero/constant";
import type { TimeWindow } from "@/lib/hero/type";

export class HeroUtil {
  static between(time: number, [start, end]: TimeWindow): boolean {
    return time >= start && time < end;
  }

  static moodAt(time: number): Mood {
    const step = HeroConstant.MOODS.find((s) => HeroUtil.between(time, s.window));
    return step ? step.mood : "idle";
  }
}
