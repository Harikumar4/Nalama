import { FeatureCard } from "@/components/landing/FeatureCard";
import { LandingConstant } from "@/lib/landing/constant";

/**
 * Description:
 *   The "What she does" section: why the calls matter, and three feature cards.
 * Returns:
 *   The section.
 */
export function WhatSheDoes() {
  return (
    <section id="what" className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
      <div className="text-center">
        <span className="rounded-md bg-leaf-tint px-3 py-1 text-xs font-semibold text-leaf">What she does</span>
        <h2 className="mx-auto mt-5 max-w-2xl font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] md:text-6xl">
          A nurse&apos;s check-in call, for every patient.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-ink-soft">
          The first days at home are when complications show up, and the hardest time for a hospital to
          reach everyone. Asha makes those calls.
        </p>
      </div>

      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {LandingConstant.FEATURES.map((feature, i) => (
          <FeatureCard key={feature.title} feature={feature} number={i + 1} />
        ))}
      </div>
    </section>
  );
}
