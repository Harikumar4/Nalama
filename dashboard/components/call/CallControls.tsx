import { PhoneIcon } from "@/components/icon/PhoneIcon";
import { CallConstant } from "@/lib/call/constant";
import type { Kind, NoticeKind, Phase } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

/**
 * Description:
 *   The End call button during a call. Once it ends: how long it lasted, why Asha ended it
 *   when she did, and a Back button.
 * Args:
 *   phase: where the call is.
 *   kind: sample or live.
 *   elapsed: seconds the call lasted.
 *   notice: why the call ended, if Asha ended it.
 *   onEnd: ends the call.
 *   onBack: returns to the start buttons.
 * Returns:
 *   The controls row.
 */
export function CallControls({
  phase,
  kind,
  elapsed,
  notice,
  onEnd,
  onBack,
}: {
  phase: Phase;
  kind: Kind;
  elapsed: number;
  notice: NoticeKind | null;
  onEnd: () => void;
  onBack: () => void;
}) {
  if (phase !== "ended") {
    return (
      <button
        onClick={onEnd}
        className="mt-5 flex w-full items-center justify-center gap-3 rounded-full bg-ink py-4 text-sm font-bold uppercase tracking-[0.12em] text-paper transition hover:bg-alarm"
      >
        <PhoneIcon className="rotate-[135deg]" /> End call
      </button>
    );
  }

  return (
    <div className="mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
      <p className="text-sm text-ink-soft">
        {kind === "sample" ? "Sample call ended" : "Call ended"} · {CallUtil.clock(elapsed)}
        {kind === "live" && " · transcript not saved"}
        {notice && (
          <>
            <br />
            {CallConstant.NOTICE[notice]}
          </>
        )}
      </p>
      <button
        onClick={onBack}
        className="rounded-full border border-ink/15 px-6 py-3 text-sm font-bold uppercase tracking-[0.12em] hover:bg-sand/50"
      >
        Back
      </button>
    </div>
  );
}
