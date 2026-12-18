"use client";

import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Input";
import { PatientConstant } from "@/lib/patient/constant";
import type { FieldKey, Mapping, ParsedSheet } from "@/lib/patient/type";
import { UiConstant } from "@/lib/ui/constant";

export function ImportMapping({
  sheet,
  mapping,
  busy,
  error,
  onMatch,
  onTab,
  onBack,
  onNext,
}: {
  sheet: ParsedSheet;
  mapping: Mapping;
  busy: boolean;
  error: string;
  onMatch: (key: FieldKey, column: number | null) => void;
  onTab: (name: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const missing = PatientConstant.FIELDS.filter((field) => field.required && (mapping[field.key] ?? null) === null);
  return (
    <section className={`${UiConstant.CARD} space-y-5`}>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Match your columns</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {sheet.fileName}: {sheet.rows.length} rows found. We guessed the matches; change any that look wrong.
        </p>
      </div>
      {sheet.sheetNames.length > 1 && (
        <label className="block max-w-sm">
          <span className="text-[13px] font-semibold">Tab used</span>
          <span className="mt-0.5 block text-xs text-ink-soft">This file has {sheet.sheetNames.length} tabs. Using &ldquo;{sheet.sheetName}&rdquo;.</span>
          <Select className="mt-1.5" value={sheet.sheetName} disabled={busy} onChange={(event) => onTab(event.target.value)}>
            {sheet.sheetNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </label>
      )}
      {sheet.skippedLines > 0 && <Notice>{sheet.skippedLines} total or footer {sheet.skippedLines === 1 ? "line was" : "lines were"} left out.</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        {PatientConstant.FIELDS.map((field) => {
          const column = mapping[field.key] ?? null;
          const empty = field.required && column === null;
          return (
            <label key={field.key} className="block">
              <span className="text-[13px] font-semibold">
                {field.label}
                {field.required ? <span className="ml-2 rounded-full bg-alarm/10 px-2 py-0.5 text-[10px] font-bold uppercase text-alarm">Required</span> : <span className="ml-2 text-xs font-normal text-ink-soft">Optional</span>}
              </span>
              <Select
                className={`mt-1.5 ${empty ? "border-alarm" : ""}`}
                value={column === null ? "" : String(column)}
                onChange={(event) => onMatch(field.key, event.target.value === "" ? null : Number(event.target.value))}
              >
                <option value="">{field.required ? "Choose a column…" : "Leave empty"}</option>
                {sheet.headers.map((heading, i) => (
                  <option key={i} value={i}>
                    {heading || `Column ${i + 1}`}
                    {sheet.rows[0]?.cells[i] ? `  (e.g. ${sheet.rows[0].cells[i].slice(0, 24)})` : ""}
                  </option>
                ))}
              </Select>
            </label>
          );
        })}
      </div>
      {missing.length > 0 && <Notice kind="note">Still to match: {missing.map((field) => field.label).join(", ")}.</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={UiConstant.BUTTON_QUIET} onClick={onBack} disabled={busy}>
          Choose another file
        </button>
        <button type="button" className={UiConstant.BUTTON} onClick={onNext} disabled={busy || missing.length > 0} aria-busy={busy}>
          {busy ? "Checking…" : "Check the rows"}
        </button>
      </div>
    </section>
  );
}
