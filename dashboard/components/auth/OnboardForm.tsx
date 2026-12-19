"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Input, Select } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useFormKey } from "@/components/ui/useFormKey";
import { signUp } from "@/lib/auth/action";
import { AuthConstant } from "@/lib/auth/constant";
import type { FormState } from "@/lib/auth/type";

export function OnboardForm() {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  const v = state.values ?? {};
  const formKey = useFormKey(state);
  return (
    <form key={formKey} action={action} className="space-y-6">
      <fieldset className="space-y-4">
        <legend className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">You, the admin</legend>
        <Field label="Your name" name="adminName" error={state.error} errorField={state.field}>
          <Input name="adminName" required maxLength={AuthConstant.NAME_MAX} defaultValue={v.adminName} autoComplete="name" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username" name="username" hint="Letters, digits, dots, underscores." error={state.error} errorField={state.field}>
            <Input name="username" required minLength={3} maxLength={32} defaultValue={v.username} autoComplete="username" autoCapitalize="none" />
          </Field>
          <Field label="Password" name="password" hint={`At least ${AuthConstant.PASSWORD_MIN} characters.`} error={state.error} errorField={state.field}>
            <Input name="password" type="password" required minLength={AuthConstant.PASSWORD_MIN} autoComplete="new-password" />
          </Field>
        </div>
        <Field label="Email" name="recoveryEmail" hint="Only for recovering your account later. Nothing is sent now." error={state.error} errorField={state.field}>
          <Input name="recoveryEmail" type="email" required defaultValue={v.recoveryEmail} autoComplete="email" />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Your hospital</legend>
        <Field label="Hospital name" name="hospitalName" hint="Asha says this when she introduces herself." error={state.error} errorField={state.field}>
          <Input name="hospitalName" required maxLength={120} defaultValue={v.hospitalName} autoComplete="organization" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City" name="city" error={state.error} errorField={state.field}>
            <Input name="city" required maxLength={80} defaultValue={v.city} />
          </Field>
          <Field label="Phone number" name="phone" hint="The number patients can call back." error={state.error} errorField={state.field}>
            <Input name="phone" type="tel" required defaultValue={v.phone} autoComplete="tel" />
          </Field>
        </div>
        <Field label="Emergency number" name="emergencyPhone" hint="Leave empty to use 108." error={state.error} errorField={state.field}>
          <Input name="emergencyPhone" type="tel" defaultValue={v.emergencyPhone} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Calls</legend>
        <Field label="Default call language" name="defaultLanguage" hint="Each patient can be switched to the other." error={state.error} errorField={state.field}>
          <Select name="defaultLanguage" defaultValue={v.defaultLanguage ?? "ta"}>
            {AuthConstant.LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {AuthConstant.LANGUAGE_LABEL[code]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Calling hours start" name="callingStart" error={state.error} errorField={state.field}>
            <Input name="callingStart" type="time" required defaultValue={v.callingStart ?? AuthConstant.DEFAULT_CALLING_START} />
          </Field>
          <Field label="Calling hours end" name="callingEnd" error={state.error} errorField={state.field}>
            <Input name="callingEnd" type="time" required defaultValue={v.callingEnd ?? AuthConstant.DEFAULT_CALLING_END} />
          </Field>
        </div>
      </fieldset>

      {state.error && !state.field && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pendingLabel="Creating your hospital…" className="w-full py-3.5">
        Create hospital
      </SubmitButton>
    </form>
  );
}
