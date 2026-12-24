"use client";

import { useEffect, useRef } from "react";
import { markCallSeen } from "@/lib/result/action";
import { ResultConstant } from "@/lib/result/constant";

export function ResultSeen({ patientId, callId }: { patientId: string; callId: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = mark.current;
    if (!element) return;
    let shown = false;
    let sent = false;
    const send = () => {
      if (sent || !shown || document.visibilityState !== "visible") return;
      sent = true;
      void markCallSeen(patientId, callId);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        shown = entries.some((entry) => entry.isIntersecting);
        send();
      },
      { threshold: ResultConstant.SEEN_RATIO },
    );
    observer.observe(element);
    document.addEventListener("visibilitychange", send);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", send);
    };
  }, [patientId, callId]);
  return <span ref={mark} aria-hidden="true" className="block h-px w-full" />;
}
