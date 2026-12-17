import { Wave } from "@/components/ui/Wave";
import { CallConstant } from "@/lib/call/constant";
import type { AshaState, Kind, Phase } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

/**
 * Description:
 *   Asha's avatar, name and status, a "Sample" tag during the sample call, and the call
 *   clock. The 5-minute cap shows only for live calls.
 * Args:
 *   phase: where the call is.
 *   kind: sample or live.
 *   ashaState: what Asha is doing.
 *   elapsed: seconds since the call connected.
 * Returns:
 *   The header row.
 */
export function CallHeader({
  phase,
  kind,
  ashaState,
  elapsed,
}: {
  phase: Phase;
  kind: Kind;
  ashaState: AshaState;
  elapsed: number;
}) {
  const live = phase === "live";
  const inCall = phase === "connecting" || live;

  return (
    <div className="flex items-center gap-4">
      <div
        className={`grid size-14 shrink-0 place-items-center rounded-full bg-leaf text-leaf-tint ${
          live && ashaState === "listening" ? "halo" : ""
        }`}
      >
        <span className="h-6 text-[22px]">
          <Wave active={live && ashaState === "speaking"} bars={5} />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl font-bold tracking-tight">Asha</p>
        <p className="text-sm text-ink-soft">{CallUtil.statusLine(phase, ashaState)}</p>
      </div>
      {phase !== "idle" && kind === "sample" && (
        <span className="rounded-full bg-sand px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
          Sample
        </span>
      )}
      {inCall && (
        <span className="font-display text-sm font-bold tabular-nums text-ink-soft">
          {CallUtil.clock(elapsed)}
          {kind === "live" && <span className="text-ink/30"> / {CallUtil.clock(CallConstant.MAX_CALL_S)}</span>}
        </span>
      )}
    </div>
  );
}
