import type { ReactNode } from "react";

export function LatencyChip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-paper/80 px-2 py-0.5 tabular-nums">{children}</span>;
}
