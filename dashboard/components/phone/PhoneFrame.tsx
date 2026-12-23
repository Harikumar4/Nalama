import type { ReactNode } from "react";
import { Wave } from "@/components/ui/Wave";

export function PhoneFrame({ hospital, status, active, children }: { hospital: string; status: string; active: boolean; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-6 py-10 text-center">
      <div className={`grid size-24 place-items-center rounded-full bg-leaf text-leaf-tint ${active ? "halo" : ""}`}>
        <span className="h-9 text-[34px]">
          <Wave active={active} bars={5} />
        </span>
      </div>
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Asha</h1>
        <p className="mt-1 text-sm text-ink-soft">{hospital ? `AI care assistant · ${hospital}` : "AI care assistant"}</p>
        <p className="mt-3 text-base font-semibold" aria-live="polite">
          {status}
        </p>
      </div>
      <div className="flex w-full flex-col items-stretch gap-3">{children}</div>
    </main>
  );
}
