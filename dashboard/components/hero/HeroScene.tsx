"use client";

import { Asha } from "@/components/asha/Asha";
import { CallCard } from "@/components/hero/CallCard";
import { CheckChips } from "@/components/hero/CheckChips";
import { DischargeCard } from "@/components/hero/DischargeCard";
import { FloatCard } from "@/components/hero/FloatCard";
import { NurseCard } from "@/components/hero/NurseCard";
import { OutcomePills } from "@/components/hero/OutcomePills";
import { useLoopClock } from "@/components/hero/useLoopClock";
import { HeroConstant } from "@/lib/hero/constant";
import { HeroUtil } from "@/lib/hero/util";

/**
 * Description:
 *   The hero animation: Asha in the middle, with the story's cards appearing around her in
 *   order (see HeroConstant). Screen readers get a one-paragraph description instead.
 * Returns:
 *   The square scene.
 */
export function HeroScene() {
  const { ref, reduced, time } = useLoopClock();

  return (
    <div ref={ref} className="relative mx-auto aspect-square w-full max-w-[560px] select-none">
      <p className="sr-only">
        Animation: a patient is discharged and calls are booked for day 2, 7 and 14. Asha calls,
        checks the wound, pain, fever and medicines, hears a fever, marks it yellow, and the nurse
        calls the patient back.
      </p>

      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute left-1/2 top-[47%] size-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(163_209_153/0.45),rgb(163_209_153/0.12)_55%,transparent_70%)]" />
        <div className="absolute left-1/2 top-[47%] size-[66%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-leaf/10" />
        <div className="absolute left-1/2 top-[47%] size-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-leaf/10" />

        <Asha
          mood={HeroUtil.moodAt(time)}
          className="absolute left-1/2 top-[47%] w-[54%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_20px_30px_rgb(79_125_85/0.18)]"
        />

        <DischargeCard time={time} />
        <CallCard time={time} reduced={reduced} />

        <FloatCard
          show={HeroUtil.between(time, HeroConstant.ASK)}
          className="left-0 top-[34%] w-[40%]"
          from="left"
        >
          <p className="font-semibold">Hi, this is Asha from City Hospital.</p>
          <p className="text-ink-soft">How are you feeling today?</p>
        </FloatCard>

        <FloatCard
          show={HeroUtil.between(time, HeroConstant.ANSWER)}
          className="right-0 top-[36%] w-[42%]"
          from="right"
          tone="patient"
        >
          <p className="font-semibold">The wound looks fine.</p>
          <p className="text-white/85">But I&apos;ve had a bit of fever.</p>
        </FloatCard>

        <CheckChips time={time} />
        <OutcomePills time={time} />
        <NurseCard time={time} />
      </div>
    </div>
  );
}
