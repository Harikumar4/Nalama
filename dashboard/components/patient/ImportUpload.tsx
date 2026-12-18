"use client";

import { Notice } from "@/components/ui/Notice";
import { PatientConstant } from "@/lib/patient/constant";
import { UiConstant } from "@/lib/ui/constant";

export function ImportUpload({ busy, error, onFile }: { busy: boolean; error: string; onFile: (file: File) => void }) {
  return (
    <section className={`${UiConstant.CARD} space-y-4`}>
      <h2 className="font-display text-xl font-bold tracking-tight">Upload your discharge list</h2>
      <p className="text-sm text-ink-soft">
        An Excel (.xlsx) or CSV file, up to 4 MB. Title lines above the table, blank rows and totals are fine. {UiConstant.DEMO_NOTE}
      </p>
      <label className="block">
        <span className="text-[13px] font-semibold">Choose a file</span>
        <input
          type="file"
          accept={PatientConstant.ACCEPT}
          disabled={busy}
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            if (chosen) onFile(chosen);
            event.target.value = "";
          }}
          className={`${UiConstant.CONTROL} mt-1.5 file:mr-3 file:rounded-full file:border-0 file:bg-leaf file:px-4 file:py-1.5 file:text-xs file:font-bold file:text-white`}
        />
      </label>
      {busy && <Notice>Reading the file…</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
    </section>
  );
}
