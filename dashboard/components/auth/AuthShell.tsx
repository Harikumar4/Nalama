import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/landing/LogoMark";

export function AuthShell({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="min-h-dvh bg-gradient-to-b from-sand via-[#f2e6d1] to-paper px-5 py-8 md:py-14">
      <div className="mx-auto max-w-lg">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Nalama home">
          <LogoMark />
          <span className="font-display text-lg font-bold tracking-tight">Nalama</span>
        </Link>
        <section className="mt-8 rounded-3xl border border-line bg-white/70 p-6 shadow-[0_24px_60px_-40px_rgb(31_27_22/0.45)] md:p-8">
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.02em]">{title}</h1>
          {intro && <div className="mt-2 text-sm leading-relaxed text-ink-soft">{intro}</div>}
          <div className="mt-6">{children}</div>
        </section>
        {footer && <p className="mt-5 text-center text-sm text-ink-soft">{footer}</p>}
      </div>
    </main>
  );
}
