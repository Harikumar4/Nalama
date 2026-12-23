import { DisconnectReason, Room, RoomEvent } from "livekit-client";
import { describe, expect, it } from "vitest";
import { LiveCall } from "@/lib/call/liveCall";
import { PhoneConstant } from "@/lib/phone/constant";
import type { PageState } from "@/lib/phone/page";
import { PhasePlan } from "@/lib/phone/phase";
import type { PhoneCall, PhoneCheck } from "@/lib/phone/type";

const NOW = 1_000_000;

const check = (call: Partial<PhoneCall> | null): PhoneCheck => ({
  found: true,
  hospital: "City Hospital",
  channel: "c",
  call: call ? { id: "call-1", status: "ringing", secondsLeft: 30, joined: false, ...call } : null,
});

const at = (phase: PageState["phase"], more: Partial<PageState> = {}): PageState => ({ ...PhasePlan.initial(), phase, hospital: "City Hospital", armed: true, ...more });

describe("the first check", () => {
  it("leaves 'checking' for the setup screen", () => {
    expect(PhasePlan.afterCheck(PhasePlan.initial(), check(null), NOW).state).toMatchObject({ phase: "setup", hospital: "City Hospital" });
  });

  it("shows an unknown link as unknown", () => {
    expect(PhasePlan.afterCheck(PhasePlan.initial(), { found: false }, NOW).state.phase).toBe("unknown");
  });

  it("does not ring before ringing is turned on", () => {
    expect(PhasePlan.afterCheck(PhasePlan.initial(), check({ status: "ringing" }), NOW).state.phase).toBe("setup");
  });

  it("peeks until ringing is turned on, then keeps the page open", () => {
    expect(PhasePlan.mode(PhasePlan.initial())).toBe("peek");
    expect(PhasePlan.mode(PhasePlan.turnedOn(at("setup", { armed: false })))).toBe("open");
    expect(PhasePlan.turnedOn(at("setup", { armed: false })).phase).toBe("ready");
  });
});

describe("a reload or a second tab during a call", () => {
  it("offers Return to call when Asha has joined and this tab isn't in it", () => {
    const step = PhasePlan.afterCheck(PhasePlan.initial(), check({ status: "in_progress", joined: true }), NOW);
    expect(step.state).toMatchObject({ phase: "dropped", callId: "call-1", note: PhoneConstant.MESSAGE.going });
  });

  it("does not offer it before Asha has joined", () => {
    expect(PhasePlan.afterCheck(PhasePlan.initial(), check({ status: "in_progress", joined: false }), NOW).state.phase).toBe("setup");
  });

  it("never takes the call over by itself", () => {
    for (const phase of ["setup", "ready", "ended"] as const) {
      const step = PhasePlan.afterCheck(at(phase), check({ status: "in_progress", joined: true }), NOW);
      expect(step.state.phase).not.toBe("connecting");
      expect(step.state.phase).not.toBe("live");
    }
  });

  it("leaves the tab that is on the call alone", () => {
    const step = PhasePlan.afterCheck(at("live", { callId: "call-1", since: NOW - 5000 }), check({ status: "in_progress", joined: true }), NOW);
    expect(step).toMatchObject({ leave: false, state: { phase: "live" } });
  });
});

describe("each way a call ends", () => {
  const live = at("live", { callId: "call-1", since: NOW - 5000 });

  it("the server says it is over: leave and show it ended", () => {
    for (const call of [null, { status: "completed" }, { id: "other" }]) {
      const step = PhasePlan.afterCheck(live, check(call), NOW);
      expect(step).toMatchObject({ leave: true, state: { phase: "ended", note: PhoneConstant.MESSAGE.ended } });
    }
  });

  it("the room disconnects and the call is still going on: offer Return to call", () => {
    expect(PhasePlan.afterDisconnect(live, check({ status: "in_progress", joined: true })).phase).toBe("dropped");
  });

  it("the room disconnects and the call is over: show it ended, not a lost connection", () => {
    expect(PhasePlan.afterDisconnect(live, check(null))).toMatchObject({ phase: "ended", note: PhoneConstant.MESSAGE.ended });
    expect(PhasePlan.afterDisconnect(live, check({ status: "completed" })).phase).toBe("ended");
  });

  it("the room disconnects and the server can't be asked: offer Return to call", () => {
    expect(PhasePlan.afterDisconnect(live, null).phase).toBe("dropped");
  });

  it("a disconnect we caused ourselves changes nothing", () => {
    expect(PhasePlan.afterDisconnect(at("ended"), null).phase).toBe("ended");
  });

  it("a dropped call that ends while the patient is away shows it ended", () => {
    const step = PhasePlan.afterCheck(at("dropped", { callId: "call-1" }), check(null), NOW);
    expect(step.state).toMatchObject({ phase: "ended", note: PhoneConstant.MESSAGE.ended });
    expect(PhasePlan.afterCheck(at("dropped", { callId: "call-1" }), check({ status: "in_progress", joined: true }), NOW).state.phase).toBe("dropped");
  });
});

describe("Asha never joining", () => {
  it("waits 30 seconds, then tells the patient Asha couldn't join and leaves", () => {
    const state = at("connecting", { callId: "call-1", since: NOW });
    expect(PhasePlan.afterCheck(state, check({ status: "in_progress", joined: false }), NOW + 29_000).leave).toBe(false);
    const late = PhasePlan.afterCheck(state, check({ status: "in_progress", joined: false }), NOW + 31_000);
    expect(late).toMatchObject({ leave: true, state: { phase: "ended", note: PhoneConstant.MESSAGE.ashaAbsent } });
  });

  it("does not complain once she has joined", () => {
    const state = at("live", { callId: "call-1", since: NOW });
    expect(PhasePlan.afterCheck(state, check({ status: "in_progress", joined: true }), NOW + 60_000).leave).toBe(false);
  });

  it("a disconnect before she joined says so", () => {
    const state = at("connecting", { callId: "call-1" });
    expect(PhasePlan.afterDisconnect(state, check({ status: "in_progress", joined: false })).note).toBe(PhoneConstant.MESSAGE.ashaAbsent);
  });
});

describe("a new call after one has ended", () => {
  it("rings from the ended screen and from ready", () => {
    for (const phase of ["ended", "ready"] as const) {
      const step = PhasePlan.afterCheck(at(phase), check({ id: "call-2", status: "ringing" }), NOW);
      expect(step.state).toMatchObject({ phase: "ringing", callId: "call-2" });
    }
  });

  it("keeps checking after a call has ended", () => {
    expect(PhasePlan.polling(at("ended"))).toBe(true);
    expect(PhasePlan.polling(at("dropped"))).toBe(true);
    expect(PhasePlan.polling(at("unknown"))).toBe(false);
  });

  it("returns to ready after Done", () => {
    expect(PhasePlan.done(at("ended", { callId: "call-1", note: "x" }))).toMatchObject({ phase: "ready", callId: null, note: null });
  });
});

describe("ringing, declining and answering", () => {
  it("does not ring again for a call that was just declined", () => {
    const ringing = at("ringing", { callId: "call-1" });
    const declined = PhasePlan.decline(ringing);
    expect(declined).toMatchObject({ phase: "ready", ignored: "call-1" });
    expect(PhasePlan.afterCheck(declined, check({ id: "call-1", status: "ringing" }), NOW).state.phase).toBe("ready");
    expect(PhasePlan.afterCheck(declined, check({ id: "call-2", status: "ringing" }), NOW).state.phase).toBe("ringing");
  });

  it("stops ringing when the call is gone, and says why", () => {
    const ringing = at("ringing", { callId: "call-1" });
    expect(PhasePlan.afterCheck(ringing, check(null), NOW).state).toMatchObject({ phase: "ready", note: PhoneConstant.MESSAGE.ended });
    expect(PhasePlan.afterCheck(ringing, check({ status: "in_progress" }), NOW).state.note).toBe(PhoneConstant.MESSAGE.answeredElsewhere);
  });

  it("keeps ringing and refreshes the countdown", () => {
    const step = PhasePlan.afterCheck(at("ringing", { callId: "call-1" }), check({ secondsLeft: 12 }), NOW);
    expect(step.state).toMatchObject({ phase: "ringing", endsAt: NOW + 12_000 });
  });

  it("starts a connecting phase when answered", () => {
    expect(PhasePlan.answer(at("ringing", { callId: "call-1" }), NOW)).toMatchObject({ phase: "connecting", since: NOW });
  });
});

describe("the moment Answer is pressed", () => {
  const connecting = PhasePlan.answer(at("ringing", { callId: "call-1" }), NOW);

  it("a check that still says ringing does not end the call", () => {
    expect(PhasePlan.afterCheck(connecting, check({ status: "ringing" }), NOW + 400)).toMatchObject({ leave: false, state: { phase: "connecting", callId: "call-1" } });
  });

  it("a check sent before Answer was pressed is ignored, whatever it says", () => {
    expect(PhasePlan.afterCheck(connecting, check(null), NOW + 400, NOW - 100)).toEqual({ leave: false, state: connecting });
  });

  it("a later check that says the call is gone still ends it", () => {
    expect(PhasePlan.afterCheck(connecting, check(null), NOW + 400, NOW + 100)).toMatchObject({ leave: true, state: { phase: "ended" } });
  });

  it("once the call is live, ringing can't be right, so it ends", () => {
    expect(PhasePlan.afterCheck({ ...connecting, phase: "live" }, check({ status: "ringing" }), NOW + 400).leave).toBe(true);
  });
});

describe("a page where ringing was never turned on", () => {
  it("asks for it again after a call that was reloaded into has ended", () => {
    const reloaded = PhasePlan.afterCheck(PhasePlan.initial(), check({ status: "in_progress", joined: true }), NOW).state;
    const ended = PhasePlan.afterCheck(reloaded, check(null), NOW).state;
    expect(ended.phase).toBe("ended");
    expect(PhasePlan.done(ended).phase).toBe("setup");
  });

  it("never rests on ready, on any path", () => {
    const off = at("ringing", { callId: "call-1", armed: false });
    expect(PhasePlan.decline(off).phase).toBe("setup");
    expect(PhasePlan.afterCheck(off, check(null), NOW).state.phase).toBe("setup");
    expect(PhasePlan.rest(at("connecting", { callId: "call-1", armed: false }), "x")).toMatchObject({ phase: "setup", callId: null, note: "x" });
    expect(PhasePlan.rest(at("connecting", { callId: "call-1" }), "x").phase).toBe("ready");
  });
});

describe("Asha hanging up", () => {
  const closedBy = (reason: DisconnectReason): PageState => {
    let state = at("live", { callId: "call-1", since: NOW });
    const quiet = () => undefined;
    const room = new Room();
    new LiveCall({ onConnected: quiet, onState: quiet, onLine: quiet, onNotice: quiet, onEnded: (deleted) => void (state = PhasePlan.closed(state, deleted)) }).listen(room);
    room.emit(RoomEvent.Disconnected, reason);
    return state;
  };

  it("ends the call at once when she closes the room", () => {
    expect(closedBy(DisconnectReason.ROOM_DELETED)).toMatchObject({ phase: "ended", note: null });
  });

  it("leaves any other lost connection to the check", () => {
    expect(closedBy(DisconnectReason.SERVER_SHUTDOWN).phase).toBe("live");
  });
});
