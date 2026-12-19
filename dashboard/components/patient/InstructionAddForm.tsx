"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/auth/type";
import { addInstruction } from "@/lib/instruction/action";
import { InstructionConstant } from "@/lib/instruction/constant";
import type { InstructionScope } from "@/lib/instruction/type";

export function InstructionAddForm({ patientId, scope }: { patientId: string; scope: InstructionScope }) {
  const [state, run] = useActionState<FormState, FormData>(addInstruction.bind(null, patientId, scope), {});
  return (
    <form action={run} className="space-y-2">
      <Field label="Add a note" name="text" hint={`Up to ${InstructionConstant.MAX_LENGTH} characters.`} error={state.error} errorField={state.field}>
        <Textarea name="text" required maxLength={InstructionConstant.MAX_LENGTH} rows={2} defaultValue={state.values?.text ?? ""} />
      </Field>
      {state.error && state.field !== "text" && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pendingLabel="Adding…">Add</SubmitButton>
    </form>
  );
}
