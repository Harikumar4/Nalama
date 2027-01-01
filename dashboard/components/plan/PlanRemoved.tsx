import type { PlanQuestion } from "@/lib/plan/type";
import { UiConstant } from "@/lib/ui/constant";

export function PlanRemoved({ removed, busy, onUndo }: { removed: PlanQuestion[]; busy: boolean; onUndo: (id: string) => void }) {
  if (removed.length === 0) return null;
  return (
    <section aria-label="Removed questions" className="space-y-1.5">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft">Removed, won&apos;t be asked</h3>
      <ul className="space-y-1.5">
        {removed.map((question) => (
          <li key={question.id} className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
            <span className="min-w-0 flex-1 basis-48 break-words">{question.question}</span>
            <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-label={`Undo removing: ${question.question}`} onClick={() => onUndo(question.id)}>
              Undo
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
