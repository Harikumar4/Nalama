"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/components/ui/useReducedMotion";
import { HeroConstant } from "@/lib/hero/constant";

export function useLoopClock() {
  const reduced = useReducedMotion();
  const [clock, setClock] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    let visible = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: HeroConstant.VISIBLE_THRESHOLD },
    );
    if (ref.current) observer.observe(ref.current);
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const step = Math.min(now - last, HeroConstant.MAX_STEP_MS);
      last = now;
      if (visible && !document.hidden) setClock((time) => (time + step) % HeroConstant.LOOP_MS);
    }, HeroConstant.TICK_MS);
    return () => {
      observer.disconnect();
      window.clearInterval(id);
    };
  }, [reduced]);

  return { ref, reduced, time: reduced ? HeroConstant.STILL_MS : clock };
}
