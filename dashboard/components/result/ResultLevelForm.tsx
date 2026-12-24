"use client";

import { useActionState, useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/auth/type";
import { setCallLevel } from "@/lib/result/action";
import { ResultConstant } from "@/lib/result/constant";
import { ResultFormat } from "@/lib/result/format";
import { UiConstant } from "@/lib/ui/constant";

export function ResultLevelForm({ patientId, callId, current }: { patientId: string; callId: string; current: string | null }) {
  const [state, run] = useActionState<FormState, FormData>(setCallLevel.bind(null, patientId, callId), {});
  const [chosen, setChosen] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const from = ResultFormat.levelName(current);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-semibold text-ink-soft">Change the level</summary>
      <form action={run} onSubmit={() => setAsking(false)} className="mt-2 space-y-2">
        <fieldset disabled={asking} className="flex flex-wrap gap-2">
          <legend className="mb-1.5 text-ink-soft">Choose the level this call should show.</legend>
          {ResultConstant.LEVELS.map((level) => (
            <label key={level} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold ${chosen === level ? "border-ink/50 bg-sand/60" : "border-line bg-white/60"}`}>
              <input type="radio" name="pick" value={level} checked={chosen === level} onChange={() => setChosen(level)} className="accent-leaf" />
              {ResultFormat.levelName(level)}
            </label>
          ))}
        </fieldset>
        <input type="hidden" name="level" value={chosen ?? ""} />
        {!asking ? (
          <button type="button" disabled={chosen === null || chosen === current} onClick={() => setAsking(true)} className={UiConstant.BUTTON_SMALL}>
            Change
          </button>
        ) : (
          <div role="group" aria-label="Confirm the change" className="space-y-2 rounded-xl border border-line bg-white/70 p-3">
            <p className="text-sm text-ink">
              Change this call {from ? `from ${from} ` : ""}to {ResultFormat.levelName(chosen)}? Your name will show beside it, and Asha&apos;s own result stays visible.
            </p>
            <div className="flex flex-wrap gap-2">
              <SubmitButton pendingLabel="Changing…" className="!px-3.5 !py-1.5 !text-[12px]">
                Yes, change it
              </SubmitButton>
              <button type="button" onClick={() => setAsking(false)} className={UiConstant.BUTTON_SMALL}>
                Keep it
              </button>
            </div>
          </div>
        )}
        <Notice kind="error">{state.error}</Notice>
      </form>
    </details>
  );
}
