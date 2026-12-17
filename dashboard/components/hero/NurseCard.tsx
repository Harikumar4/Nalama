import { FloatCard } from "@/components/hero/FloatCard";
import { SceneIcon } from "@/components/hero/SceneIcon";
import { HeroConstant } from "@/lib/hero/constant";
import { HeroUtil } from "@/lib/hero/util";
import { IconConstant } from "@/lib/icon/constant";

/**
 * Description:
 *   The last step: the nurse is alerted with the transcript, then calls the patient back.
 * Args:
 *   time: milliseconds into the loop.
 * Returns:
 *   The card.
 */
export function NurseCard({ time }: { time: number }) {
  const calling = time >= HeroConstant.NURSE_CALLING_AT;

  return (
    <FloatCard
      show={HeroUtil.between(time, HeroConstant.NURSE)}
      className="left-0 top-[6%] w-[46%]"
      from="left"
    >
      <div className="flex items-center gap-2">
        <SceneIcon
          className={calling ? "bg-leaf text-white" : "bg-amber-100 text-amber-800"}
          path={calling ? IconConstant.CHECK : IconConstant.BELL}
        />
        <div className="min-w-0">
          <p className="truncate font-semibold">{calling ? "Nurse calling back" : "Nurse alerted"}</p>
          <p className="truncate text-ink-soft">Fever 101°F · with transcript</p>
        </div>
      </div>
    </FloatCard>
  );
}
