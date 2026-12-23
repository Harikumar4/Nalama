"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLiveCall } from "@/components/call/useLiveCall";
import { CallConstant } from "@/lib/call/constant";
import { CallUnavailableError } from "@/lib/call/error";
import type { AshaState, NoticeKind, TokenReply } from "@/lib/call/type";
import { PhoneApi, PhoneApiError, PhoneLog, PhoneRealtime } from "@/lib/phone/client";
import { PhoneConstant } from "@/lib/phone/constant";
import type { PageState } from "@/lib/phone/page";
import { PhasePlan } from "@/lib/phone/phase";
import { RingTone } from "@/lib/phone/ringTone";

export function usePhonePage(token: string) {
  const [state, setState] = useState<PageState>(PhasePlan.initial);
  const latest = useRef(state);
  const tone = useRef<RingTone | null>(null);
  const channel = useRef<string | null>(null);
  const subscribed = useRef(false);
  const busy = useRef(false);
  const rejoin = useRef(false);
  const ending = useRef(false);

  const change = useCallback((next: PageState) => {
    latest.current = next;
    setState(next);
  }, []);

  const update = useCallback(
    (fn: (current: PageState) => PageState) => {
      change(fn(latest.current));
    },
    [change],
  );

  const refreshRef = useRef<() => Promise<void>>(async () => undefined);

  const subscribe = useCallback(() => {
    if (subscribed.current || !channel.current || !latest.current.armed) return;
    subscribed.current = true;
    const leave = PhoneRealtime.join(channel.current, () => void refreshRef.current());
    window.addEventListener("pagehide", leave, { once: true });
  }, []);

  const live = useLiveCall(
    useMemo(
      () => ({
        onConnected: () => update((current) => ({ ...current, phase: "live", elapsed: 0, note: null })),
        onState: (asha: AshaState) => update((current) => ({ ...current, asha })),
        onLine: () => undefined,
        onNotice: (kind: NoticeKind) => {
          const text = CallConstant.NOTICE[kind];
          if (kind === "answeredElsewhere" || kind === "callEnded") update((current) => PhasePlan.rest(current, text));
          else update((current) => ({ ...current, phase: "ended", note: text }));
        },
        onEnded: (deleted: boolean) => {
          update((current) => PhasePlan.closed(current, deleted));
          if (ending.current || !PhasePlan.onCall(latest.current)) return;
          void PhoneApi.check(token, "peek").then(
            (check) => update((current) => PhasePlan.afterDisconnect(current, check)),
            (error: unknown) => {
              PhoneLog.warn("check after disconnect failed", error);
              update((current) => PhasePlan.afterDisconnect(current, null));
            },
          );
        },
      }),
      [update, token],
    ),
    useCallback(async (): Promise<TokenReply> => {
      const id = latest.current.callId;
      if (!id) throw new CallUnavailableError("callEnded");
      if (rejoin.current) {
        const grant = await PhoneApi.rejoin(token, id);
        if (!grant) throw new CallUnavailableError("callEnded");
        return { success: true, ...grant };
      }
      const reply = await PhoneApi.answer(token, id);
      if (!reply.answered) throw new CallUnavailableError(reply.reason === "answered_elsewhere" ? "answeredElsewhere" : "callEnded");
      return { success: true, ...reply.grant };
    }, [token]),
  );

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const asked = Date.now();
      const check = await PhoneApi.check(token, PhasePlan.mode(latest.current));
      if (check.found) channel.current ??= check.channel;
      const step = PhasePlan.afterCheck(latest.current, check, Date.now(), asked);
      change(step.state);
      subscribe();
      if (step.leave) live.end();
    } catch (error) {
      if (!(error instanceof PhoneApiError)) throw error;
      PhoneLog.warn("check failed", error);
      if (error.status === 503) update((current) => ({ ...current, phase: "unknown" }));
    } finally {
      busy.current = false;
    }
  }, [token, change, update, subscribe, live]);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    tone.current = new RingTone();
    const first = setTimeout(() => void refresh(), 0);
    return () => {
      clearTimeout(first);
      tone.current?.stop();
    };
  }, [refresh]);

  const phase = state.phase;
  const polling = PhasePlan.polling(state);

  useEffect(() => {
    if (!polling) return;
    const poll = setInterval(() => void refresh(), PhoneConstant.CHECK_MS);
    const wake = () => void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    return () => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
    };
  }, [polling, refresh]);

  useEffect(() => {
    if (phase === "ringing") tone.current?.start(PhoneConstant.RING_SECONDS_MAX);
    else tone.current?.stop();
  }, [phase]);

  useEffect(() => {
    if (phase !== "ringing") return;
    const watch = setInterval(() => {
      if (Date.now() >= latest.current.endsAt) void refresh();
    }, 500);
    return () => clearInterval(watch);
  }, [phase, refresh]);

  useEffect(() => {
    if (phase !== "live") return;
    const clock = setInterval(() => update((current) => ({ ...current, elapsed: current.elapsed + 1 })), 1000);
    return () => clearInterval(clock);
  }, [phase, update]);

  useEffect(() => {
    if (phase !== "dropped") return;
    const give = setTimeout(() => void refresh(), PhoneConstant.RETURN_WINDOW_MS);
    return () => clearTimeout(give);
  }, [phase, refresh]);

  const turnOn = useCallback(async () => {
    tone.current?.unlock();
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      mic.getTracks().forEach((track) => track.stop());
    } catch (error) {
      if (error instanceof DOMException) return update((current) => ({ ...current, micDenied: true }));
      throw error;
    }
    update(PhasePlan.turnedOn);
    subscribe();
    if ("locks" in navigator) void navigator.locks.request(PhoneConstant.LOCK_NAME, () => new Promise<void>(() => undefined));
    window.addEventListener("pagehide", () => PhoneApi.close(token));
    await refresh();
  }, [update, subscribe, refresh, token]);

  const answer = useCallback(async () => {
    if (!latest.current.callId) return;
    update((current) => PhasePlan.answer(current, Date.now()));
    await live.start("en-IN");
  }, [live, update]);

  const returnToCall = useCallback(async () => {
    rejoin.current = true;
    update((current) => PhasePlan.returning(current, Date.now()));
    await live.start("en-IN");
    rejoin.current = false;
  }, [live, update]);

  const decline = useCallback(async () => {
    const id = latest.current.callId;
    update(PhasePlan.decline);
    if (!id) return;
    try {
      await PhoneApi.decline(token, id);
    } catch (error) {
      if (!(error instanceof PhoneApiError)) throw error;
      PhoneLog.warn("decline failed", error);
    }
  }, [update, token]);

  const end = useCallback(async () => {
    const id = latest.current.callId;
    ending.current = true;
    live.silence();
    update((current) => ({ ...current, muted: true }));
    try {
      if (id) await PhoneApi.hangUp(token, id);
    } catch (error) {
      if (!(error instanceof PhoneApiError)) throw error;
      PhoneLog.warn("hang up not heard", error);
    }
    update((current) => ({ ...current, phase: "ended", note: null }));
    live.end();
    ending.current = false;
  }, [live, update, token]);

  const mute = useCallback(() => {
    const next = !latest.current.muted;
    live.mute(next);
    update((current) => ({ ...current, muted: next }));
  }, [live, update]);

  const done = useCallback(() => {
    update(PhasePlan.done);
    void refresh();
  }, [update, refresh]);

  return { state, turnOn, answer, decline, end, mute, done, returnToCall };
}
