"use client";

import { PhoneFrame } from "@/components/phone/PhoneFrame";
import { PhoneLive } from "@/components/phone/PhoneLive";
import { PhoneRinging } from "@/components/phone/PhoneRinging";
import { PhoneSetup } from "@/components/phone/PhoneSetup";
import { usePhonePage } from "@/components/phone/usePhonePage";
import { Notice } from "@/components/ui/Notice";
import { CallUtil } from "@/lib/call/util";
import { PhoneConstant } from "@/lib/phone/constant";
import { UiConstant } from "@/lib/ui/constant";

export function PhonePage({ token }: { token: string }) {
  const { state, turnOn, answer, decline, end, mute, done, returnToCall } = usePhonePage(token);
  const { phase } = state;

  if (phase === "checking") {
    return (
      <PhoneFrame hospital="" status="Checking this link…" active={false}>
        {null}
      </PhoneFrame>
    );
  }
  if (phase === "unknown") {
    return (
      <PhoneFrame hospital="" status={PhoneConstant.MESSAGE.unknownLink} active={false}>
        {null}
      </PhoneFrame>
    );
  }
  if (phase === "setup") {
    return (
      <PhoneFrame hospital={state.hospital} status="Waiting for a call" active={false}>
        <Notice kind="note">{state.note}</Notice>
        <PhoneSetup micDenied={state.micDenied} onTurnOn={() => void turnOn()} />
      </PhoneFrame>
    );
  }
  if (phase === "ringing") {
    return (
      <PhoneFrame hospital={state.hospital} status={`Asha is calling from ${state.hospital}`} active>
        <PhoneRinging hospital={state.hospital} onAnswer={() => void answer()} onDecline={() => void decline()} />
      </PhoneFrame>
    );
  }
  if (phase === "connecting") {
    return (
      <PhoneFrame hospital={state.hospital} status="Connecting…" active={false}>
        {null}
      </PhoneFrame>
    );
  }
  if (phase === "live") {
    return (
      <PhoneFrame hospital={state.hospital} status={CallUtil.statusLine("live", state.asha)} active={state.asha === "speaking"}>
        <PhoneLive elapsed={state.elapsed} muted={state.muted} onMute={mute} onEnd={() => void end()} />
      </PhoneFrame>
    );
  }
  if (phase === "dropped") {
    return (
      <PhoneFrame hospital={state.hospital} status={state.note === PhoneConstant.MESSAGE.going ? "Call in progress" : "Connection lost"} active={false}>
        <Notice kind="note">{state.note}</Notice>
        <button type="button" onClick={() => void returnToCall()} className={`${UiConstant.BUTTON} w-full py-4`}>
          Return to call
        </button>
      </PhoneFrame>
    );
  }
  if (phase === "ended") {
    return (
      <PhoneFrame hospital={state.hospital} status={`Call ended · ${CallUtil.clock(state.elapsed)}`} active={false}>
        <Notice kind="note">{state.note}</Notice>
        <button type="button" onClick={done} className={`${UiConstant.BUTTON_QUIET} w-full py-4`}>
          Done
        </button>
      </PhoneFrame>
    );
  }
  return (
    <PhoneFrame hospital={state.hospital} status="Ready. Keep this page open." active={false}>
      <Notice kind="note">{state.note}</Notice>
    </PhoneFrame>
  );
}
