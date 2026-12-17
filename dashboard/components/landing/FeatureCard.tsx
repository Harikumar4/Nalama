import { ArrowIcon } from "@/components/icon/ArrowIcon";
import type { Feature } from "@/lib/landing/type";

/**
 * Description:
 *   One feature card, with an icon, its number, a short text and an arrow to the call section.
 * Args:
 *   feature: the card's content.
 *   number: its position, shown as 01, 02, 03.
 * Returns:
 *   The card.
 */
export function FeatureCard({ feature, number }: { feature: Feature; number: number }) {
  return (
    <article className="group flex flex-col rounded-[28px] border border-line bg-gradient-to-b from-white/70 to-paper p-7 transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgb(31_27_22/0.45)]">
      <span className="grid size-11 place-items-center rounded-full bg-sand text-ink">
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={feature.iconPath} />
        </svg>
      </span>
      <span className="mt-8 font-display text-sm font-bold text-ink/35">0{number}</span>
      <h3 className="mt-1 font-display text-2xl font-bold tracking-tight">{feature.title}</h3>
      <p className="mt-3 flex-1 leading-relaxed text-ink-soft">{feature.body}</p>
      <div className="mt-8 flex items-center justify-between">
        <span className="text-xs font-semibold text-ink-soft">{feature.tag}</span>
        <a
          href="#try"
          aria-label={`Try: ${feature.title}`}
          className="grid size-10 place-items-center rounded-full border border-ink/15 transition group-hover:border-leaf group-hover:bg-leaf group-hover:text-white"
        >
          <ArrowIcon />
        </a>
      </div>
    </article>
  );
}
