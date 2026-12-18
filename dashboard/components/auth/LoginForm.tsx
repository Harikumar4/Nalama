"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { signIn } from "@/lib/auth/action";
import type { FormState } from "@/lib/auth/type";

export function LoginForm() {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Username" name="username" error={state.error} errorField={state.field}>
        <Input name="username" required defaultValue={state.values?.username} autoComplete="username" autoCapitalize="none" autoFocus />
      </Field>
      <Field label="Password" name="password" error={state.error} errorField={state.field}>
        <Input name="password" type="password" required autoComplete="current-password" />
      </Field>
      {state.error && !state.field && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pendingLabel="Signing in…" className="w-full py-3.5">
        Sign in
      </SubmitButton>
    </form>
  );
}
