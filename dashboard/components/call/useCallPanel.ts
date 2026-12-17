"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveCall } from "@/components/call/useLiveCall";
import { CallConstant } from "@/lib/call/constant";
import { SamplePlayer } from "@/lib/call/samplePlayer";
import type { AshaState, Kind, Language, Line, NoticeKind, Phase } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

/**
 * Description:
 *   The call panel's state: which call is running, what Asha is doing, the lines shown so
 *   far, the call clock, the language for the next call and any notice to show. The sample call plays through SamplePlayer.
 *   The live call runs through useLiveCall. A notice before the call connects sends the
 *   visitor back to the start buttons. One during the call shows once the call has ended.
 *   The clock counts from a start timestamp kept in a ref, set once when the call goes live,
 *   so a re-render can't reset it. The 5-minute cutoff is checked in the timer callback
 *   rather than inside a state update, so React can't fire it twice.
 * Returns:
 *   The panel's state and its actions: setLanguage, startSample, startLive, endCall and back.
 */
export function useCallPanel() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [kind, setKind] = useState<Kind>("sample");
  const [language, setLanguage] = useState<Language>(CallConstant.DEFAULT_LANGUAGE);
  const [notice, setNotice] = useState<NoticeKind | null>(null);
  const [ashaState, setAshaState] = useState<AshaState>("listening");
  const [shown, setShown] = useState<Line[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const player = useRef<SamplePlayer | null>(null);
  const startedAt = useRef(0);

  const finish = useCallback(() => {
    setAshaState("listening");
    setPhase((current) => (current === "idle" ? current : "ended"));
  }, []);

  const live = useLiveCall({
    onConnected: () => setPhase("live"),
    onState: setAshaState,
    onLine: (line) => setShown((lines) => CallUtil.upsert(lines, line)),
    onNotice: (kind) => {
      setNotice(kind);
      if (kind === "micDenied" || kind === "connectionFailed" || kind === "tooManyCalls") {
        setPhase("idle");
      }
    },
    onEnded: finish,
  });

  const endCall = useCallback(() => {
    player.current?.cancel();
    live.end();
    finish();
  }, [live, finish]);

  const reset = useCallback((next: Kind) => {
    setKind(next);
    setNotice(null);
    setShown([]);
    setElapsed(0);
    startedAt.current = 0;
    setPhase("connecting");
    setAshaState("listening");
  }, []);

  const startSample = useCallback(() => {
    player.current ??= new SamplePlayer({
      onConnected: () => setPhase("live"),
      onState: setAshaState,
      onLine: (line) => setShown((lines) => [...lines, line]),
      onFinished: endCall,
    });
    reset("sample");
    player.current.start(language);
  }, [endCall, reset, language]);

  const startLive = useCallback(() => {
    reset("live");
    void live.start(language);
  }, [live, reset, language]);

  const back = useCallback(() => {
    setNotice(null);
    setPhase("idle");
  }, []);

  useEffect(() => {
    if (phase !== "live") return;
    startedAt.current ||= Date.now();
    const id = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt.current) / 1000);
      setElapsed(seconds);
      if (kind === "live" && seconds >= CallConstant.MAX_CALL_S) endCall();
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, kind, endCall]);

  useEffect(() => {
    const current = player;
    return () => current.current?.cancel();
  }, []);

  return {
    phase,
    kind,
    language,
    notice,
    ashaState,
    shown,
    elapsed,
    setLanguage,
    startSample,
    startLive,
    endCall,
    back,
  };
}
