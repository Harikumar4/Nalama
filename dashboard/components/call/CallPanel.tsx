"use client";

import { CallControls } from "@/components/call/CallControls";
import { CallHeader } from "@/components/call/CallHeader";
import { CallStart } from "@/components/call/CallStart";
import { CallSummary } from "@/components/call/CallSummary";
import { Transcript } from "@/components/call/Transcript";
import { useCallPanel } from "@/components/call/useCallPanel";

/**
 * Description:
 *   The call panel: Asha's header, then either the two start buttons or the running call
 *   with its transcript, summary and controls.
 * Returns:
 *   The panel card.
 */
export function CallPanel() {
  const call = useCallPanel();

  return (
    <div className="rounded-[30px] bg-paper p-5 shadow-[0_40px_80px_-45px_rgb(31_27_22/0.55)] md:p-7">
      <CallHeader phase={call.phase} kind={call.kind} ashaState={call.ashaState} elapsed={call.elapsed} />

      {call.phase === "idle" ? (
        <CallStart
          language={call.language}
          notice={call.notice}
          onLanguage={call.setLanguage}
          onSample={call.startSample}
          onLive={call.startLive}
        />
      ) : (
        <>
          <Transcript phase={call.phase} ashaState={call.ashaState} lines={call.shown} />
          <CallSummary lines={call.shown} />
          <CallControls
            phase={call.phase}
            kind={call.kind}
            elapsed={call.elapsed}
            notice={call.notice}
            onEnd={call.endCall}
            onBack={call.back}
          />
        </>
      )}
    </div>
  );
}
