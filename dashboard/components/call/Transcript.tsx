"use client";

import { useEffect, useRef } from "react";
import { Bubble } from "@/components/call/Bubble";
import { ThinkingDots } from "@/components/call/ThinkingDots";
import type { AshaState, Line, Phase } from "@/lib/call/type";

export function Transcript({
  phase,
  ashaState,
  lines,
}: {
  phase: Phase;
  ashaState: AshaState;
  lines: Line[];
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  return (
    <div
      ref={box}
      aria-live="polite"
      className="mt-6 h-80 space-y-3 overflow-y-auto rounded-2xl bg-sand/40 p-4 md:h-96"
    >
      {phase === "connecting" && (
        <p className="pt-28 text-center text-sm text-ink-soft">Connecting you to Asha…</p>
      )}
      {lines.map((line) => (
        <Bubble key={line.id} line={line} />
      ))}
      {phase === "live" && ashaState === "thinking" && <ThinkingDots />}
    </div>
  );
}
