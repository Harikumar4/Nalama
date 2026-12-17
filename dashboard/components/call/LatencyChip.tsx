import type { ReactNode } from "react";

/**
 * Description:
 *   A small pill for one latency number under Asha's reply.
 * Args:
 *   children: the text inside the pill.
 * Returns:
 *   The pill.
 */
export function LatencyChip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-paper/80 px-2 py-0.5 tabular-nums">{children}</span>;
}
