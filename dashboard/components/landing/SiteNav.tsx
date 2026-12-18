import Link from "next/link";
import { LogoMark } from "@/components/landing/LogoMark";
import { LandingConstant } from "@/lib/landing/constant";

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
      <div className="flex items-center gap-2">
        <Link
          href="/onboard"
          className="rounded-full bg-ink px-3.5 py-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-paper hover:bg-ink/85 sm:px-4 sm:text-[13px] sm:tracking-[0.1em]"
        >
          <span className="sm:hidden">Onboard</span>
          <span className="hidden sm:inline">Onboard your hospital</span>
        </Link>
        <a
          href="#call"
          className="rounded-full border border-ink/15 bg-paper/70 px-3.5 py-2 text-[12px] font-semibold uppercase tracking-[0.08em] hover:bg-paper sm:px-4 sm:text-[13px] sm:tracking-[0.1em]"
        >
          Call Asha
        </a>
      </div>
    </nav>
  );
}
