"use client";

import { ImportTopicChoices } from "@/components/patient/ImportTopicChoices";
import { choiceKey } from "@/components/patient/useImportWizard";
import { Notice } from "@/components/ui/Notice";
import type { ImportPreview } from "@/lib/patient/type";
import { UiConstant } from "@/lib/ui/constant";

export function ImportReview({
  preview,
  choices,
  busy,
  error,
  onChoose,
  onBack,
  onImport,
}: {
  preview: ImportPreview;
  choices: Record<string, string>;
  busy: boolean;
  error: string;
  onChoose: (kind: string, name: string, value: string) => void;
  onBack: () => void;
  onImport: () => void;
}) {
  const ready = preview.rows.filter((row) => row.status === "ready").length;
  const updates = preview.rows.filter((row) => row.status === "update").length;
  const bad = preview.rows.filter((row) => row.status === "bad");
  const warned = preview.rows.filter((row) => row.status !== "bad" && row.warnings.length > 0);
  const undecided = preview.unknownTopics.filter((topic) => !choices[choiceKey(topic.kind, topic.name)]).length;
  const importable = ready + updates;
  return (
    <section className={`${UiConstant.CARD} space-y-6`}>
      <h2 className="font-display text-xl font-bold tracking-tight">Check before importing</h2>
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-leaf-tint px-4 py-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-leaf">Ready to add</dt>
          <dd className="font-display text-3xl font-extrabold">{ready}</dd>
        </div>
        <div className="rounded-2xl bg-sand/60 px-4 py-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Will update</dt>
          <dd className="font-display text-3xl font-extrabold">{updates}</dd>
        </div>
        <div className={`rounded-2xl px-4 py-3 ${bad.length ? "bg-alarm/10" : "bg-sand/60"}`}>
          <dt className={`text-xs font-bold uppercase tracking-[0.08em] ${bad.length ? "text-alarm" : "text-ink-soft"}`}>Bad rows, skipped</dt>
          <dd className="font-display text-3xl font-extrabold">{bad.length}</dd>
        </div>
      </dl>
      {bad.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-display text-lg font-bold tracking-tight">Bad rows</h3>
          <ul className="max-h-72 space-y-1 overflow-y-auto rounded-2xl border border-line bg-white/60 p-3 text-sm">
            {bad.map((row) => (
              <li key={row.row}>
                <span className="font-semibold">Row {row.row}:</span> {row.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {warned.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-display text-lg font-bold tracking-tight">Warnings</h3>
          <p className="text-sm text-ink-soft">These patients are imported anyway, with the value left empty.</p>
          <ul className="max-h-72 space-y-1 overflow-y-auto rounded-2xl border border-line bg-white/60 p-3 text-sm">
            {warned.flatMap((row) =>
              row.warnings.map((warning, i) => (
                <li key={`${row.row}-${i}`}>
                  <span className="font-semibold">Row {row.row}:</span> {warning}
                </li>
              )),
            )}
          </ul>
        </div>
      )}
      <ImportTopicChoices preview={preview} choices={choices} onChoose={onChoose} />
      {importable === 0 && <Notice>Nothing here can be imported. Go back and check the column match.</Notice>}
      {undecided > 0 && <Notice>Choose what to do with {undecided} new {undecided === 1 ? "name" : "names"} above to continue.</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      <p className="text-xs text-ink-soft">The import is all or nothing: if anything goes wrong, nothing is saved.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={UiConstant.BUTTON_QUIET} onClick={onBack} disabled={busy}>
          Back to matching
        </button>
        <button type="button" className={UiConstant.BUTTON} onClick={onImport} disabled={busy || importable === 0 || undecided > 0} aria-busy={busy}>
          {busy ? "Importing…" : `Import ${importable} ${importable === 1 ? "patient" : "patients"}`}
        </button>
      </div>
    </section>
  );
}
