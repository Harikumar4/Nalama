import Link from "next/link";
import type { ImportResult } from "@/lib/patient/type";
import { UiConstant } from "@/lib/ui/constant";

export function ImportDone({ result, onAgain }: { result: ImportResult; onAgain: () => void }) {
  return (
    <section className={`${UiConstant.CARD} space-y-5`}>
      <h2 className="font-display text-xl font-bold tracking-tight">Import finished</h2>
      <ul className="space-y-1 text-sm">
        <li>
          <span className="font-semibold">{result.added}</span> {result.added === 1 ? "patient" : "patients"} added
        </li>
        <li>
          <span className="font-semibold">{result.updated}</span> updated
        </li>
        <li>
          <span className="font-semibold">{result.skipped}</span> skipped
        </li>
      </ul>
      <div className="flex flex-wrap gap-2">
        <Link href="/patients" className={UiConstant.BUTTON}>
          Go to the patient list
        </Link>
        <button type="button" className={UiConstant.BUTTON_QUIET} onClick={onAgain}>
          Import another file
        </button>
      </div>
    </section>
  );
}
