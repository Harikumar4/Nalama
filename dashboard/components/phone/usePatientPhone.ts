"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cancelRinging, makeNewLink, readCallStatus, readPatientLink, startCall } from "@/lib/phone/action";
import { PhoneConstant } from "@/lib/phone/constant";
import type { LiveCallInfo, StaffCallResult } from "@/lib/phone/type";
import { PhoneUtil } from "@/lib/phone/util";

export type PatientPhoneState = {
  info: LiveCallInfo | null;
  error: string | null;
  askHours: boolean;
  askNewLink: boolean;
  link: string | null;
  copied: boolean;
  busy: boolean;
  seconds: number;
};

export function usePatientPhone(patientId: string, initial: LiveCallInfo | null) {
  const router = useRouter();
  const [state, setState] = useState<PatientPhoneState>({ info: initial, error: null, askHours: false, askNewLink: false, link: null, copied: false, busy: false, seconds: 0 });
  const skew = useRef(initial?.call ? PhoneUtil.skew(initial.call.serverNow) : 0);
  const working = useRef(false);
  const wasLive = useRef(false);

  const merge = useCallback((result: StaffCallResult) => {
    if (result.info?.call) skew.current = PhoneUtil.skew(result.info.call.serverNow);
    setState((current) => ({ ...current, info: result.info ?? current.info }));
  }, []);

  const finish = useCallback(
    (result: StaffCallResult) => {
      merge(result);
      setState((current) => ({ ...current, error: result.error ?? null, busy: false }));
    },
    [merge],
  );

  const act = useCallback(
    async (run: () => Promise<StaffCallResult>) => {
      working.current = true;
      setState((current) => ({ ...current, busy: true, error: null }));
      try {
        finish(await run());
      } catch (error) {
        if (!(error instanceof Error)) throw error;
        setState((current) => ({ ...current, busy: false, error: PhoneConstant.MESSAGE.actionFailed }));
      } finally {
        working.current = false;
      }
    },
    [finish],
  );

  const refresh = useCallback(async () => {
    if (working.current || document.visibilityState === "hidden") return;
    try {
      merge(await readCallStatus(patientId));
    } catch (error) {
      if (!(error instanceof Error)) throw error;
    }
  }, [patientId, merge]);

  const live = state.info?.call ? PhoneConstant.LIVE_STATUSES.includes(state.info.call.status) : false;

  useEffect(() => {
    const timer = setInterval(() => void refresh(), live ? PhoneConstant.STAFF_LIVE_MS : PhoneConstant.STAFF_IDLE_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [live, refresh]);

  useEffect(() => {
    if (wasLive.current && !live) router.refresh();
    wasLive.current = live;
  }, [live, router]);

  useEffect(() => {
    if (state.info?.call?.status !== "in_progress") return;
    const answeredAt = state.info.call.answeredAt;
    if (!answeredAt) return;
    const tick = () => setState((current) => ({ ...current, seconds: PhoneUtil.elapsedSeconds(answeredAt, skew.current) }));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [state.info?.call?.status, state.info?.call?.answeredAt]);

  const call = useCallback(
    async (confirmHours: boolean) => {
      setState((current) => ({ ...current, askHours: false }));
      working.current = true;
      setState((current) => ({ ...current, busy: true, error: null }));
      try {
        const result = await startCall(patientId, confirmHours);
        if (result.confirm) return setState((current) => ({ ...current, busy: false, askHours: true }));
        finish(result);
      } catch (error) {
        if (!(error instanceof Error)) throw error;
        setState((current) => ({ ...current, busy: false, error: PhoneConstant.MESSAGE.actionFailed }));
      } finally {
        working.current = false;
      }
    },
    [patientId, finish],
  );

  const cancel = useCallback(async () => {
    const id = state.info?.call?.id;
    if (id) await act(() => cancelRinging(patientId, id));
  }, [act, patientId, state.info?.call?.id]);

  const copy = useCallback(async () => {
    working.current = true;
    setState((current) => ({ ...current, busy: true, error: null }));
    try {
      const result = await readPatientLink(patientId);
      if (!result.link) return setState((current) => ({ ...current, busy: false, error: result.error ?? PhoneConstant.MESSAGE.actionFailed }));
      try {
        await navigator.clipboard.writeText(result.link);
        setState((current) => ({ ...current, busy: false, copied: true, link: null }));
        setTimeout(() => setState((current) => ({ ...current, copied: false })), PhoneConstant.COPY_RESET_MS);
      } catch (error) {
        if (!(error instanceof Error)) throw error;
        setState((current) => ({ ...current, busy: false, link: result.link ?? null, error: PhoneConstant.MESSAGE.copyFailed }));
      }
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      setState((current) => ({ ...current, busy: false, error: PhoneConstant.MESSAGE.actionFailed }));
    } finally {
      working.current = false;
    }
  }, [patientId]);

  const renew = useCallback(async () => {
    setState((current) => ({ ...current, askNewLink: false, link: null }));
    await act(() => makeNewLink(patientId));
  }, [act, patientId]);

  const ask = useCallback((change: Partial<PatientPhoneState>) => setState((current) => ({ ...current, ...change })), []);

  return { state, live, call, cancel, copy, renew, ask };
}
