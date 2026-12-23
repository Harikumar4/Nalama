import { PhoneIcon } from "@/components/icon/PhoneIcon";
import { CallUtil } from "@/lib/call/util";
import { UiConstant } from "@/lib/ui/constant";

export function PhoneLive({ elapsed, muted, onMute, onEnd }: { elapsed: number; muted: boolean; onMute: () => void; onEnd: () => void }) {
  return (
    <>
      <p className="font-display text-4xl font-bold tabular-nums" aria-label={`Call time ${CallUtil.clock(elapsed)}`}>
        {CallUtil.clock(elapsed)}
      </p>
      <button type="button" onClick={onMute} aria-pressed={muted} className={`${UiConstant.BUTTON_QUIET} w-full py-4`}>
        {muted ? "Unmute" : "Mute"}
      </button>
      <button
        type="button"
        onClick={onEnd}
        className="flex w-full items-center justify-center gap-3 rounded-full bg-ink py-4 text-sm font-bold uppercase tracking-[0.12em] text-paper transition hover:bg-alarm"
      >
        <PhoneIcon className="rotate-[135deg]" /> End call
      </button>
    </>
  );
}
