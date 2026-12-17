import { FloatCard } from "@/components/hero/FloatCard";
import { SceneIcon } from "@/components/hero/SceneIcon";
import { Wave } from "@/components/ui/Wave";
import { HeroConstant } from "@/lib/hero/constant";
import { HeroUtil } from "@/lib/hero/util";
import { IconConstant } from "@/lib/icon/constant";

/**
 * Description:
 *   Step two: the phone rings ("Calling patient…"), then the call is on, with a moving voice
 *   wave.
 * Args:
 *   time: milliseconds into the loop.
 *   reduced: whether the visitor prefers less motion, which keeps the wave still.
 * Returns:
 *   The card.
 */
export function CallCard({ time, reduced }: { time: number; reduced: boolean }) {
  const ringing = HeroUtil.between(time, HeroConstant.RINGING);

  return (
    <FloatCard
      show={HeroUtil.between(time, HeroConstant.CALL)}
      className="right-0 top-[3%] w-[44%]"
      from="right"
    >
      <div className="flex items-center gap-2">
        <SceneIcon
          className={ringing ? "ring-shake bg-ink text-white" : "bg-leaf text-white"}
          path={IconConstant.PHONE}
        />
        <div className="min-w-0">
          <p className="truncate font-semibold">{ringing ? "Calling patient…" : "On call · Day 2"}</p>
          <p className="flex h-3 items-center gap-1 truncate text-ink-soft">
            {ringing ? (
              "9:30 am"
            ) : (
              <span className="h-3 text-[9px] text-leaf">
                <Wave active={!reduced} bars={7} />
              </span>
            )}
          </p>
        </div>
      </div>
    </FloatCard>
  );
}
