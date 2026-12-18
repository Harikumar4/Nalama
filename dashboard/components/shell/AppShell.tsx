import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/landing/LogoMark";
import { AppNav } from "@/components/shell/AppNav";
import { SignOutButton } from "@/components/shell/SignOutButton";
import type { SessionStaff } from "@/lib/auth/type";
import { ShellConstant } from "@/lib/shell/constant";

export function AppShell({ staff, hospitalName, children }: { staff: SessionStaff; hospitalName: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-sand/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-3 md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex items-center justify-between gap-4">
            <Link href="/patients" className="flex min-w-0 items-center gap-2.5" aria-label="Patients">
              <LogoMark />
              <span className="min-w-0">
                <span className="block truncate font-display text-[15px] font-bold leading-tight tracking-tight">{hospitalName}</span>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">Nalama</span>
              </span>
            </Link>
            <div className="flex items-center gap-3 md:hidden">
              <span className="text-right text-xs text-ink-soft">
                <span className="block font-semibold text-ink">{staff.fullName}</span>
                {ShellConstant.ROLE_LABEL[staff.role]}
              </span>
              <SignOutButton />
            </div>
          </div>
          <AppNav role={staff.role} />
          <div className="hidden items-center gap-3 md:flex">
            <span className="text-right text-xs text-ink-soft">
              <span className="block font-semibold text-ink">{staff.fullName}</span>
              {ShellConstant.ROLE_LABEL[staff.role]}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-6 md:px-8 md:py-8">{children}</main>
    </div>
  );
}
