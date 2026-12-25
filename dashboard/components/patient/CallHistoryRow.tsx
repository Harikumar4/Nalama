import { ResultCard } from "@/components/result/ResultCard";
import { ResultTag } from "@/components/result/ResultTag";
import { ResultFormat } from "@/lib/result/format";
import { HistoryFormat } from "@/lib/schedule/history";
import type { HistoryItem } from "@/lib/schedule/type";

export function CallHistoryRow({ call, open, patientId, own }: { call: HistoryItem; open: boolean; patientId: string; own: boolean }) {
  const details = [HistoryFormat.who(call), HistoryFormat.duration(call), HistoryFormat.ending(call), HistoryFormat.language(call)].filter(Boolean);
  const timing = new Map(call.timings.map((entry) => [entry.position, entry]));
  const transcript =
    call.lines.length === 0 ? (
      <p className="mt-2 text-xs text-ink-soft">Nothing was said on this call.</p>
    ) : (
      <ol className="mt-2 space-y-1.5">
        {call.lines.map((line) => {
          const reply = timing.get(line.position);
          return (
            <li key={line.position} id={ResultFormat.lineId(call.id, line.position)} tabIndex={-1} className="scroll-mt-24 rounded-md text-sm target:bg-leaf-tint focus:bg-leaf-tint focus:outline-none">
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
    );
  return (
    <li className="rounded-xl border border-line bg-white/60 px-3 py-2 text-sm">
      <details open={open}>
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span>{HistoryFormat.title(call)}</span>
          {call.result ? <ResultTag label={call.result.label} /> : <span className="text-ink-soft">{HistoryFormat.status(call)}</span>}
        </summary>
        {call.result && <ResultCard callId={call.id} patientId={patientId} result={call.result} own={own} />}
        <p className="mt-2 text-xs text-ink-soft">{details.join(" · ")}</p>
        {call.result ? (
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-ink-soft">Transcript ({call.lines.length} lines)</summary>
            {transcript}
          </details>
        ) : (
          transcript
        )}
      </details>
    </li>
  );
}
