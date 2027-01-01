"use client";

import { useRef } from "react";
import { PlanScreen } from "@/components/plan/constant";
import { Field } from "@/components/ui/Field";
import { UiConstant } from "@/lib/ui/constant";

export function PlanAddForm({ busy, onAdd }: { busy: boolean; onAdd: (text: string) => Promise<boolean> }) {
  const field = useRef<HTMLTextAreaElement>(null);

  async function add(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const text = (field.current?.value ?? "").trim();
    if (!text || !(await onAdd(text)) || !field.current) return;
    field.current.value = "";
    field.current.focus();
  }

  return (
    <form onSubmit={add} className="space-y-2">
      <Field label="Add a question" name="text" hint={`Up to ${PlanScreen.MAX_LENGTH} characters. Asha asks it in the patient's language.`}>
        <textarea ref={field} name="text" required maxLength={PlanScreen.MAX_LENGTH} rows={2} className={`${UiConstant.CONTROL} min-h-20`} />
      </Field>
      <button type="submit" className={UiConstant.BUTTON_QUIET} disabled={busy} aria-busy={busy}>
        {busy ? "Working…" : "Add"}
      </button>
    </form>
  );
}
