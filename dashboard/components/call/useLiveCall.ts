"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { ConnectionFailedError, MicDeniedError, TooManyCallsError } from "@/lib/call/error";
import { LiveCall } from "@/lib/call/liveCall";
import type { Language, LiveCallEvents } from "@/lib/call/type";

/**
 * Description:
 *   Runs a live call with Asha for the panel. Owns one LiveCall across renders and turns its
 *   known failures into notices. Leaving the page ends the call.
 * Args:
 *   events: how the panel wants to hear about the call.
 * Returns:
 *   start, which asks for the mic and joins in the given language, and end, which hangs up.
 *   The same object on every render, so effects that depend on it don't restart.
 */
export function useLiveCall(events: LiveCallEvents) {
  const latest = useRef(events);
  const call = useRef<LiveCall | null>(null);

  useEffect(() => {
    latest.current = events;
  }, [events]);

  const start = useCallback(async (language: Language) => {
    call.current ??= new LiveCall({
      onConnected: () => latest.current.onConnected(),
      onState: (state) => latest.current.onState(state),
      onLine: (line) => latest.current.onLine(line),
      onNotice: (kind) => latest.current.onNotice(kind),
      onEnded: () => latest.current.onEnded(),
    });
    try {
      await call.current.start(language);
    } catch (error) {
      if (error instanceof MicDeniedError) return latest.current.onNotice("micDenied");
      if (error instanceof TooManyCallsError) return latest.current.onNotice("tooManyCalls");
      if (error instanceof ConnectionFailedError) {
        return latest.current.onNotice("connectionFailed");
      }
      throw error;
    }
  }, []);

  const end = useCallback(() => {
    void call.current?.end();
  }, []);

  useEffect(() => {
    const current = call;
    return () => void current.current?.end();
  }, []);

  return useMemo(() => ({ start, end }), [start, end]);
}
