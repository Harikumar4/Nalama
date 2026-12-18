"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { resetWithInvite } from "@/lib/auth/action";
import { AuthConstant } from "@/lib/auth/constant";
import type { FormState } from "@/lib/auth/type";

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(resetWithInvite.bind(null, token), {});
  return (
    <form action={action} className="space-y-4">
      <Field label="New password" name="password" hint={`At least ${AuthConstant.PASSWORD_MIN} characters.`} error={state.error} errorField={state.field}>
        <Input name="password" type="password" required minLength={AuthConstant.PASSWORD_MIN} autoComplete="new-password" autoFocus />
      </Field>
      {state.error && !state.field && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pendingLabel="Saving…" className="w-full py-3.5">
        Set password and sign in
      </SubmitButton>
    </form>
  );
}
