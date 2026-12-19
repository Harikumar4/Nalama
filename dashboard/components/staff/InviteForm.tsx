"use client";

import { useActionState } from "react";
import { LinkBox } from "@/components/staff/LinkBox";
import { Field } from "@/components/ui/Field";
import { Input, Select } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useFormKey } from "@/components/ui/useFormKey";
import { AuthConstant } from "@/lib/auth/constant";
import { createInvite, type LinkState } from "@/lib/invite/action";
import { UiConstant } from "@/lib/ui/constant";

export function InviteForm() {
  const [state, action] = useActionState<LinkState, FormData>(createInvite, {});
  const formKey = useFormKey(state);
  return (
    <section className={UiConstant.CARD}>
      <h2 className="font-display text-xl font-bold tracking-tight">Invite someone</h2>
      <p className="mt-1 text-sm text-ink-soft">The link works once and expires in 3 days. Share it yourself; nothing is emailed.</p>
      <form key={formKey} action={action} className="mt-5 space-y-4">
        <Field label="Full name" name="fullName" error={state.error} errorField={state.field}>
          <Input name="fullName" required maxLength={AuthConstant.NAME_MAX} defaultValue={state.values?.fullName} />
        </Field>
        <Field label="Role" name="role" error={state.error} errorField={state.field}>
          <Select name="role" defaultValue={state.values?.role ?? "nurse"}>
            {AuthConstant.INVITE_ROLES.map((role) => (
              <option key={role} value={role}>
                {role === "doctor" ? "Doctor" : "Nurse"}
              </option>
            ))}
          </Select>
        </Field>
        {state.error && !state.field && <Notice kind="error">{state.error}</Notice>}
        <SubmitButton pendingLabel="Making the link…">Make invite link</SubmitButton>
      </form>
      {state.link && <LinkBox path={state.link} label="Invite link, shown once" />}
    </section>
  );
}
