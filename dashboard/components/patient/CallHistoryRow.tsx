import { HistoryFormat } from "@/lib/schedule/history";
import type { HistoryItem } from "@/lib/schedule/type";

export function CallHistoryRow({ call }: { call: HistoryItem }) {
  const details = [HistoryFormat.who(call), HistoryFormat.duration(call), HistoryFormat.ending(call), HistoryFormat.language(call)].filter(Boolean);
  const timing = new Map(call.timings.map((entry) => [entry.position, entry]));
  return (
    <li className="rounded-xl border border-line bg-white/60 px-3 py-2 text-sm">
      <details>
        <summary className="flex cursor-pointer justify-between gap-3">
          <span>{HistoryFormat.title(call)}</span>
          <span className="text-ink-soft">{HistoryFormat.status(call)}</span>
        </summary>
        <p className="mt-2 text-xs text-ink-soft">{details.join(" · ")}</p>
        {call.lines.length === 0 ? (
          <p className="mt-2 text-xs text-ink-soft">Nothing was said on this call.</p>
        ) : (
          <ol className="mt-2 space-y-1.5">
            {call.lines.map((line) => {
              const reply = timing.get(line.position);
              return (
                <li key={line.position} className="text-sm">
                  <span className="font-semibold">{line.speaker === "asha" ? "Asha" : "Patient"}: </span>
                  {line.text}
                  {reply && (
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      heard {HistoryFormat.seconds(reply.endOfSpeechMs)} · transcript {HistoryFormat.seconds(reply.sttMs)} · first word {HistoryFormat.seconds(reply.llmFirstWordMs)} · first sound{" "}
                      {HistoryFormat.seconds(reply.ttsFirstSoundMs)} · total {HistoryFormat.seconds(reply.totalMs)}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </details>
    </li>
  );
}
