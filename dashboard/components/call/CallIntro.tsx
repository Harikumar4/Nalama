import { CallConstant } from "@/lib/call/constant";

/**
 * Description:
 *   The left side of the "Try it" section: what to do, things to say on a live call, and
 *   headline numbers.
 * Returns:
 *   The intro column.
 */
export function CallIntro() {
  return (
    <div className="md:col-span-5">
      <span className="rounded-md bg-paper px-3 py-1 text-xs font-semibold text-leaf">Try it</span>
      <h2 className="mt-5 font-display text-5xl font-extrabold leading-[0.98] tracking-[-0.035em] md:text-6xl">
        Talk to Asha.
      </h2>
      <p className="mt-5 max-w-sm leading-relaxed text-ink-soft">
        Hear a sample call first, or call her yourself and speak as if you were a patient a few days
        after surgery.
      </p>

      <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">
        On a live call, try saying
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {CallConstant.TRY_SAYING.map((phrase) => (
          <li key={phrase} className="rounded-full border border-ink/10 bg-paper/70 px-3.5 py-1.5 text-sm">
            {phrase}
          </li>
        ))}
      </ul>

      <dl className="mt-10 grid max-w-sm grid-cols-3 gap-3 border-t border-ink/10 pt-6">
        {CallConstant.STATS.map((stat) => (
          <div key={stat.label}>
            <dt className="font-display text-2xl font-extrabold tracking-tight">{stat.value}</dt>
            <dd className="text-xs text-ink-soft">{stat.label}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
