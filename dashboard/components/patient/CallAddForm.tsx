"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/auth/type";
import { addCall } from "@/lib/schedule/action";

export function CallAddForm({ patientId, hoursText }: { patientId: string; hoursText: string }) {
  const [state, run] = useActionState<FormState, FormData>(addCall.bind(null, patientId), {});
  return (
    <form action={run} className="flex flex-col gap-3 rounded-2xl border border-line bg-white/50 p-4 sm:flex-row sm:items-end">
      <div className="sm:max-w-xs sm:flex-1">
        <Field label="Add a call" name="when" hint={`India time. Calling hours ${hoursText}.`} error={state.error} errorField={state.field}>
          <Input type="datetime-local" name="when" required defaultValue={state.values?.when ?? ""} />
        </Field>
      </div>
      <SubmitButton pendingLabel="Adding…">Add call</SubmitButton>
      {state.error && state.field !== "when" && <Notice kind="error">{state.error}</Notice>}
    </form>
  );
}
