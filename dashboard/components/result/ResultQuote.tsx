"use client";

import { ResultFormat } from "@/lib/result/format";

export function ResultQuote({ callId, line, quote }: { callId: string; line: number | null; quote: string }) {
  if (line === null) return <q className="font-semibold text-ink">{quote}</q>;
  const id = ResultFormat.lineId(callId, line);
  const show = () => {
    const target = document.getElementById(id);
    const fold = target?.closest("details");
    if (fold) fold.open = true;
    target?.focus();
  };
  return (
    <a href={`#${id}`} onClick={show} className="font-semibold text-ink underline decoration-leaf/50 underline-offset-4 hover:decoration-leaf" aria-label={`${quote} (go to this line in the transcript)`}>
      <q>{quote}</q>
    </a>
  );
}
