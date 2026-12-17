import { HeroConstant } from "@/lib/hero/constant";
import { HeroUtil } from "@/lib/hero/util";

/**
 * Description:
 *   The three alert levels appear, then the rules pick one: yellow grows, the others fade.
 * Args:
 *   time: milliseconds into the loop.
 * Returns:
 *   The row of level pills.
 */
export function OutcomePills({ time }: { time: number }) {
  const picked = time >= HeroConstant.PICK_AT;

  return (
    <div className="absolute inset-x-0 top-[80%] flex flex-wrap justify-center gap-1.5 md:gap-2">
      {HeroConstant.OUTCOMES.map((outcome, i) => {
        const start = HeroConstant.OUTCOME_START + i * HeroConstant.OUTCOME_STEP;
        const on = HeroUtil.between(time, [start, HeroConstant.OUTCOME_END]);
        const isPick = outcome.level === HeroConstant.PICKED_LEVEL;
        const look =
          picked && isPick
            ? "scale-110 bg-amber-50 text-amber-900 shadow-md ring-amber-300"
            : picked
              ? "bg-white/60 text-ink/40 ring-line"
              : "bg-white/90 ring-line";
        return (
          <span
            key={outcome.level}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 transition-all duration-500 md:text-xs ${
              on ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
            } ${look}`}
          >
            <span className={`size-2 rounded-full ${outcome.dot}`} />
            {outcome.label}
          </span>
        );
      })}
    </div>
  );
}
