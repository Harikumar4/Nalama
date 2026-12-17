import { FloatCard } from "@/components/hero/FloatCard";
import { SceneIcon } from "@/components/hero/SceneIcon";
import { HeroConstant } from "@/lib/hero/constant";
import { HeroUtil } from "@/lib/hero/util";
import { IconConstant } from "@/lib/icon/constant";

/**
 * Description:
 *   Step one of the story: the discharge summary arrives, then the follow-up calls are booked.
 * Args:
 *   time: milliseconds into the loop.
 * Returns:
 *   The card.
 */
export function DischargeCard({ time }: { time: number }) {
  const booked = time >= HeroConstant.BOOKED_AT;

  return (
    <FloatCard
      show={HeroUtil.between(time, HeroConstant.DISCHARGE)}
      className="left-0 top-[4%] w-[46%]"
      from="left"
    >
      <div className="flex items-center gap-2">
        <SceneIcon className="bg-sand text-ink" path={IconConstant.DOCUMENT} />
        <div className="min-w-0">
          <p className="truncate font-semibold">Discharge summary</p>
          <p className="truncate text-ink-soft">Knee replacement · sent home</p>
        </div>
      </div>
      <div
        className={`mt-2 flex flex-wrap gap-1 transition-all duration-500 ${
          booked ? "opacity-100" : "translate-y-1 opacity-0"
        }`}
      >
        <span className="text-ink-soft">Calls booked:</span>
        {HeroConstant.BOOKED_DAYS.map((day, i) => (
          <span
            key={day}
            className={`rounded-full px-1.5 font-semibold ${
              i === 0 ? "bg-leaf text-white" : "bg-leaf-tint text-leaf"
            }`}
          >
            {day}
          </span>
        ))}
      </div>
    </FloatCard>
  );
}
