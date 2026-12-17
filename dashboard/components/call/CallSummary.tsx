import { CallConstant } from "@/lib/call/constant";
import type { Line } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

/**
 * Description:
 *   What Asha heard so far and the alert level it adds up to. The rules engine fills this in
 *   later. For now the notes come from the sample script.
 * Args:
 *   lines: the lines shown so far.
 * Returns:
 *   The two summary cards.
 */
export function CallSummary({ lines }: { lines: Line[] }) {
  const notes = CallUtil.notesOf(lines);
  const level = notes.some((note) => note.level === "yellow") ? "yellow" : "green";

  return (
    <div className="mt-4 grid grid-cols-2 gap-3">
      <div className="rounded-2xl border border-line p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Heard</p>
        {notes.length === 0 ? (
          <p className="mt-1.5 text-sm font-semibold">Nothing yet</p>
        ) : (
          <ul className="mt-1.5 flex flex-wrap gap-1">
            {notes.map((note) => (
              <li
                key={note.label}
                className={`bubble-in rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  note.level === "yellow" ? "bg-amber-100 text-amber-900" : "bg-leaf-tint text-leaf"
                }`}
              >
                {note.label}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="rounded-2xl border border-line p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Level</p>
        <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
          <span
            className={`size-2.5 shrink-0 rounded-full ${level === "yellow" ? "bg-amber-500" : "bg-leaf"}`}
          />
          {CallConstant.LEVEL_TEXT[level]}
        </p>
      </div>
    </div>
  );
}
