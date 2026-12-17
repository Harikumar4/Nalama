import { HeroScene } from "@/components/hero/HeroScene";
import { HeroTitle } from "@/components/hero/HeroTitle";
import { ArrowIcon } from "@/components/icon/ArrowIcon";
import { BuiltWith } from "@/components/landing/BuiltWith";
import { SiteNav } from "@/components/landing/SiteNav";

/**
 * Description:
 *   The top of the page: navigation, the headline and buttons on the left, the Asha animation
 *   on the right, and the built-with strip underneath.
 * Returns:
 *   The hero section.
 */
export function Hero() {
  return (
    <section className="relative bg-gradient-to-b from-sand via-[#f2e6d1] to-paper">
      <SiteNav />

      <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 pb-12 pt-8 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-4 lg:pb-16 lg:pt-6">
        <div className="text-center lg:text-left">
          <HeroTitle />

          <p
            className="rise mx-auto mt-8 max-w-xl text-lg leading-relaxed text-ink-soft md:text-xl lg:mx-0"
            style={{ animationDelay: "0.45s" }}
          >
            An AI voice agent that phones patients once they&apos;re home, in Tamil and English,
            listens for warning signs, and alerts their nurse.
          </p>

          <div
            className="rise mt-9 flex flex-wrap items-center justify-center gap-4 lg:justify-start"
            style={{ animationDelay: "0.6s" }}
          >
            <a
              href="#call"
              className="rounded-full bg-leaf px-8 py-4 text-sm font-bold uppercase tracking-[0.12em] text-white shadow-[0_10px_30px_-10px_rgb(23_131_74/0.7)] transition hover:-translate-y-0.5 hover:bg-leaf-bright"
            >
              Call Asha
            </a>
            <a
              href="#what"
              className="group inline-flex items-center gap-3 text-sm font-bold uppercase tracking-[0.12em]"
            >
              How it works
              <ArrowIcon className="transition group-hover:rotate-45" />
            </a>
          </div>
        </div>

        <div className="rise" style={{ animationDelay: "0.35s" }}>
          <HeroScene />
        </div>
      </div>

      <BuiltWith />
    </section>
  );
}
