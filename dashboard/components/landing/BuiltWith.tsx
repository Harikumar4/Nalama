import { LandingConstant } from "@/lib/landing/constant";

/**
 * Description:
 *   The built-with strip under the hero, in place of partner logos.
 * Returns:
 *   The strip.
 */
export function BuiltWith() {
  return (
    <div id="built" className="mx-auto max-w-6xl px-5 md:px-8">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-ink/10 py-6 md:justify-between md:gap-x-8">
        <span className="w-full text-center text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft md:w-auto">
          Built with
        </span>
        {LandingConstant.BUILT_WITH.map((name) => (
          <span key={name} className="font-display text-[15px] font-bold tracking-tight text-ink/70 md:text-lg">
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
