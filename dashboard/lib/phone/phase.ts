import { PhoneConstant } from "@/lib/phone/constant";
import type { PageState } from "@/lib/phone/page";
import type { PhoneCall, PhoneCheck } from "@/lib/phone/type";

export type PhaseStep = { state: PageState; leave: boolean };

export class PhasePlan {
  static initial(): PageState {
    return { phase: "checking", hospital: "", callId: null, endsAt: 0, since: 0, note: null, micDenied: false, muted: false, elapsed: 0, asha: "listening", armed: false, ignored: null };
  }

  static onCall(state: PageState): boolean {
    return state.phase === "connecting" || state.phase === "live";
  }

  static polling(state: PageState): boolean {
    return state.phase !== "unknown";
  }

  static mode(state: PageState): "open" | "peek" {
    return state.armed ? "open" : "peek";
  }

  static rest(state: PageState, note: string | null): PageState {
    return { ...state, phase: state.armed ? "ready" : "setup", callId: null, note };
  }

  static afterCheck(state: PageState, check: PhoneCheck, now: number, asked = now): PhaseStep {
    if (PhasePlan.onCall(state) && asked < state.since) return { state, leave: false };
    if (!check.found) return { state: { ...state, phase: "unknown" }, leave: PhasePlan.onCall(state) };
    const base = { ...state, hospital: check.hospital };
    const call = check.call;
    if (PhasePlan.onCall(state)) return PhasePlan.whileOnCall(base, call, now);
    if (state.phase === "dropped") {
      if (call && call.status === "in_progress" && call.id === state.callId) return { state: base, leave: false };
      return { state: { ...base, phase: "ended", note: PhoneConstant.MESSAGE.ended }, leave: false };
    }
    const ringing = call && call.status === "ringing" && call.id !== state.ignored ? call : null;
    if (state.phase === "checking") {
      if (call && call.status === "in_progress" && call.joined) return { state: { ...base, phase: "dropped", callId: call.id, note: PhoneConstant.MESSAGE.going }, leave: false };
      return { state: { ...base, phase: "setup" }, leave: false };
    }
    if (state.phase === "setup") {
      if (call && call.status === "in_progress" && call.joined) return { state: { ...base, phase: "dropped", callId: call.id, note: PhoneConstant.MESSAGE.going }, leave: false };
      return { state: base, leave: false };
    }
    if (state.phase === "ringing") {
      if (ringing && ringing.id === state.callId) return { state: { ...base, endsAt: now + ringing.secondsLeft * 1000 }, leave: false };
      const elsewhere = call !== null && call.status === "in_progress";
      return { state: PhasePlan.rest(base, elsewhere ? PhoneConstant.MESSAGE.answeredElsewhere : PhoneConstant.MESSAGE.ended), leave: false };
    }
    if (ringing && state.armed) return { state: { ...base, phase: "ringing", callId: ringing.id, endsAt: now + ringing.secondsLeft * 1000, note: null }, leave: false };
    if (call && call.status === "in_progress" && call.joined && state.phase === "ready") return { state: { ...base, phase: "dropped", callId: call.id, note: PhoneConstant.MESSAGE.going }, leave: false };
    return { state: base, leave: false };
  }

  static whileOnCall(state: PageState, call: PhoneCall | null, now: number): PhaseStep {
    const answering = state.phase === "connecting" && call?.status === "ringing";
    const mine = call !== null && call.id === state.callId && (call.status === "in_progress" || answering);
    if (!mine) return { state: { ...state, phase: "ended", note: PhoneConstant.MESSAGE.ended }, leave: true };
    if (!call.joined && now - state.since > PhoneConstant.JOIN_WAIT_MS) return { state: { ...state, phase: "ended", note: PhoneConstant.MESSAGE.ashaAbsent }, leave: true };
    return { state, leave: false };
  }

  static afterDisconnect(state: PageState, check: PhoneCheck | null): PageState {
    if (!PhasePlan.onCall(state)) return state;
    if (check === null) return { ...state, phase: "dropped", note: PhoneConstant.MESSAGE.dropped };
    const call = check.found ? check.call : null;
    if (call && call.id === state.callId && call.status === "in_progress" && call.joined) return { ...state, phase: "dropped", note: PhoneConstant.MESSAGE.dropped };
    if (call && call.id === state.callId && call.status === "in_progress" && !call.joined) return { ...state, phase: "ended", note: PhoneConstant.MESSAGE.ashaAbsent };
    return { ...state, phase: "ended", note: PhoneConstant.MESSAGE.ended };
  }

  static closed(state: PageState, deleted: boolean): PageState {
    return deleted && PhasePlan.onCall(state) ? { ...state, phase: "ended", note: null } : state;
  }

  static decline(state: PageState): PageState {
    return { ...PhasePlan.rest(state, null), ignored: state.callId };
  }

  static answer(state: PageState, now: number): PageState {
    return { ...state, phase: "connecting", note: null, since: now, elapsed: 0, muted: false };
  }

  static returning(state: PageState, now: number): PageState {
    return { ...state, phase: "connecting", note: null, since: now };
  }

  static turnedOn(state: PageState): PageState {
    return { ...state, armed: true, micDenied: false, phase: state.phase === "setup" ? "ready" : state.phase };
  }

  static done(state: PageState): PageState {
    return { ...PhasePlan.rest(state, null), elapsed: 0, muted: false };
  }
}
