import { HeroConstant } from "@/lib/hero/constant";
import { HeroUtil } from "@/lib/hero/util";

/**
 * Description:
 *   What Asha checks on the call, popping in one by one. The fever chip is amber.
 * Args:
 *   time: milliseconds into the loop.
 * Returns:
 *   The row of chips.
 */
export function CheckChips({ time }: { time: number }) {
  return (
    <div className="absolute inset-x-0 top-[80%] flex flex-wrap justify-center gap-1.5 md:gap-2">
      {HeroConstant.CHECKS.map((check) => {
        const on = HeroUtil.between(time, [check.at, HeroConstant.CHECKS_END]);
        return (
          <span
            key={check.label}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-sm ring-1 transition-all duration-500 md:text-xs ${
              check.ok ? "bg-white/90 ring-line" : "bg-amber-50 text-amber-800 ring-amber-300"
            } ${on ? "translate-y-0 scale-100 opacity-100" : "translate-y-2 scale-90 opacity-0"}`}
          >
            <span
              className={`grid size-3.5 place-items-center rounded-full text-[8px] text-white ${
                check.ok ? "bg-leaf" : "bg-amber-500"
              }`}
            >
              {check.ok ? "✓" : "!"}
            </span>
            {check.label}
          </span>
        );
      })}
    </div>
  );
}
