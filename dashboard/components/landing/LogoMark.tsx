import { LandingConstant } from "@/lib/landing/constant";

/**
 * Description:
 *   The Nalama logo mark: three still bars of a voice wave in a dark circle.
 * Returns:
 *   The mark.
 */
export function LogoMark() {
  return (
    <span className="grid size-9 place-items-center rounded-full bg-ink text-paper">
      <span className="flex h-4 items-center gap-[3px]" aria-hidden="true">
        {LandingConstant.LOGO_BARS.map((height) => (
          <span key={height} className="w-[3px] rounded-full bg-paper" style={{ height: `${height}%` }} />
        ))}
      </span>
    </span>
  );
}
