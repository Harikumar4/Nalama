import { LatencyChip } from "@/components/call/LatencyChip";
import type { Line } from "@/lib/call/type";

/**
 * Description:
 *   One line of the transcript. Asha's lines sit left, the patient's right. Under a patient
 *   line: what Asha noted. Under Asha's line: how long she took to hear, think and speak.
 * Args:
 *   line: the line to show.
 * Returns:
 *   The chat bubble.
 */
export function Bubble({ line }: { line: Line }) {
  const asha = line.who === "asha";
  return (
    <div className={`bubble-in flex flex-col ${asha ? "items-start" : "items-end"}`}>
      <div
        className={`max-w-[85%] rounded-3xl px-4 py-3 leading-relaxed ${
          asha ? "rounded-bl-md bg-paper shadow-sm" : "rounded-br-md bg-leaf text-white"
        }`}
      >
        {line.display ?? line.text}
      </div>
      {line.note && (
        <p
          className={`mt-1.5 px-1 text-[11px] font-semibold ${
            line.note.level === "yellow" ? "text-amber-700" : "text-leaf"
          }`}
        >
          Asha noted: {line.note.label}
        </p>
      )}
      {line.latency && (
        <p className="mt-1.5 flex flex-wrap gap-1.5 px-1 text-[11px] font-semibold text-ink-soft">
          <LatencyChip>heard you {line.latency.heard.toFixed(1)}s</LatencyChip>
          <LatencyChip>thought {line.latency.thought.toFixed(1)}s</LatencyChip>
          <LatencyChip>spoke {line.latency.spoke.toFixed(1)}s</LatencyChip>
        </p>
      )}
    </div>
  );
}
