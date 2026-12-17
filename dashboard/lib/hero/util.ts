import type { Mood } from "@/lib/asha/type";
import { HeroConstant } from "@/lib/hero/constant";
import type { TimeWindow } from "@/lib/hero/type";

/**
 * Description:
 *   Helpers for reading the hero timeline.
 */
export class HeroUtil {
  /**
   * Description:
   *   Tells whether a moment falls inside a window. The start counts, the end doesn't.
   * Args:
   *   time: milliseconds into the loop.
   *   window: the start and end of the window.
   * Returns:
   *   True inside the window.
   */
  static between(time: number, [start, end]: TimeWindow): boolean {
    return time >= start && time < end;
  }

  /**
   * Description:
   *   Asha's mood at a moment of the loop.
   * Args:
   *   time: milliseconds into the loop.
   * Returns:
   *   The mood, idle outside every step.
   */
  static moodAt(time: number): Mood {
    const step = HeroConstant.MOODS.find((s) => HeroUtil.between(time, s.window));
    return step ? step.mood : "idle";
  }
}
