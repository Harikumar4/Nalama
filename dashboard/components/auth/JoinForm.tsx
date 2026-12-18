"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { joinWithInvite } from "@/lib/auth/action";
import { AuthConstant } from "@/lib/auth/constant";
import type { FormState } from "@/lib/auth/type";

export function JoinForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(joinWithInvite.bind(null, token), {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Choose a username" name="username" hint="Letters, digits, dots, underscores." error={state.error} errorField={state.field}>
        <Input name="username" required minLength={3} maxLength={32} defaultValue={state.values?.username} autoComplete="username" autoCapitalize="none" autoFocus />
      </Field>
      <Field label="Choose a password" name="password" hint={`At least ${AuthConstant.PASSWORD_MIN} characters. Only you will know it.`} error={state.error} errorField={state.field}>
        <Input name="password" type="password" required minLength={AuthConstant.PASSWORD_MIN} autoComplete="new-password" />
      </Field>
      {state.error && !state.field && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pendingLabel="Creating your account…" className="w-full py-3.5">
        Join
      </SubmitButton>
    </form>
  );
}
