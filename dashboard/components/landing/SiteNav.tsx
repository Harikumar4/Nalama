import { LogoMark } from "@/components/landing/LogoMark";
import { LandingConstant } from "@/lib/landing/constant";

/**
 * Description:
 *   The top bar: logo, section links (hidden on phones) and a "Call Asha" button.
 * Returns:
 *   The nav element.
 */
export function SiteNav() {
  return (
    <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
      <a href="#" className="flex items-center gap-2.5" aria-label="Nalama home">
        <LogoMark />
        <span className="font-display text-lg font-bold tracking-tight">Nalama</span>
      </a>
      <div className="hidden items-center gap-8 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-soft md:flex">
        {LandingConstant.NAV_LINKS.map((link) => (
          <a key={link.href} href={link.href} className="hover:text-ink">
            {link.label}
          </a>
        ))}
      </div>
      <a
        href="#call"
        className="rounded-full border border-ink/15 bg-paper/70 px-4 py-2 text-[13px] font-semibold uppercase tracking-[0.1em] hover:bg-paper"
      >
        Call Asha
      </a>
    </nav>
  );
}
