"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { CallUnavailableError, ConnectionFailedError, MicDeniedError, TooManyCallsError } from "@/lib/call/error";
import { LiveCall } from "@/lib/call/liveCall";
import type { Language, LiveCallEvents, TokenSource } from "@/lib/call/type";

export function useLiveCall(events: LiveCallEvents, tokenSource?: TokenSource) {
  const latest = useRef(events);
  const call = useRef<LiveCall | null>(null);
  const source = useRef(tokenSource);

  useEffect(() => {
    source.current = tokenSource;
  }, [tokenSource]);

  useEffect(() => {
    latest.current = events;
  }, [events]);

  const start = useCallback(async (language: Language) => {
    call.current ??= new LiveCall(
      {
        onConnected: () => latest.current.onConnected(),
        onState: (state) => latest.current.onState(state),
        onLine: (line) => latest.current.onLine(line),
        onNotice: (kind) => latest.current.onNotice(kind),
        onEnded: (deleted) => latest.current.onEnded(deleted),
      },
      source.current ? (chosen) => source.current!(chosen) : undefined,
    );
    try {
      await call.current.start(language);
    } catch (error) {
      if (error instanceof MicDeniedError) return latest.current.onNotice("micDenied");
      if (error instanceof TooManyCallsError) return latest.current.onNotice("tooManyCalls");
      if (error instanceof CallUnavailableError) return latest.current.onNotice(error.reason);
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

  const silence = useCallback(() => {
    call.current?.silence();
  }, []);

  const mute = useCallback((muted: boolean) => {
    call.current?.setMuted(muted);
  }, []);

  return useMemo(() => ({ start, end, mute, silence }), [start, end, mute, silence]);
}
