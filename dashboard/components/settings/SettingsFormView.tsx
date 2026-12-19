"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Input, Select } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { AuthConstant } from "@/lib/auth/constant";
import type { FormState } from "@/lib/auth/type";
import { HospitalConstant } from "@/lib/hospital/constant";
import { saveSettings } from "@/lib/hospital/action";
import type { Row } from "@/lib/supabase/type";
import { UiConstant } from "@/lib/ui/constant";

export function SettingsFormView({ hospital }: { hospital: Row<"hospitals"> }) {
  const [state, action] = useActionState<FormState, FormData>(saveSettings, {});
  const v = state.values ?? {};
  const common = { error: state.error, errorField: state.field };
  return (
    <form action={action} className={`${UiConstant.CARD} space-y-6`}>
      <fieldset className="space-y-4">
        <legend className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Your hospital</legend>
        <Field label="Hospital name" name="hospitalName" hint="Asha says this when she introduces herself." {...common}>
          <Input name="hospitalName" required maxLength={HospitalConstant.NAME_MAX} defaultValue={v.hospitalName ?? hospital.name} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City" name="city" {...common}>
            <Input name="city" required maxLength={HospitalConstant.CITY_MAX} defaultValue={v.city ?? hospital.city} />
          </Field>
          <Field label="Phone number" name="phone" hint="The number patients can call back." {...common}>
            <Input name="phone" type="tel" required defaultValue={v.phone ?? hospital.phone} />
          </Field>
        </div>
        <Field label="Emergency number" name="emergencyPhone" hint="Leave empty to use 108." {...common}>
          <Input name="emergencyPhone" type="tel" defaultValue={v.emergencyPhone ?? (hospital.emergency_phone === AuthConstant.DEFAULT_EMERGENCY ? "" : hospital.emergency_phone)} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Calls</legend>
        <Field label="Default call language" name="defaultLanguage" hint="Each patient can be switched to the other." {...common}>
          <Select name="defaultLanguage" key={v.defaultLanguage ?? hospital.default_language} defaultValue={v.defaultLanguage ?? hospital.default_language}>
            {AuthConstant.LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {AuthConstant.LANGUAGE_LABEL[code]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Calling hours start" name="callingStart" {...common}>
            <Input name="callingStart" type="time" required defaultValue={v.callingStart ?? hospital.calling_start.slice(0, 5)} />
          </Field>
          <Field label="Calling hours end" name="callingEnd" {...common}>
            <Input name="callingEnd" type="time" required defaultValue={v.callingEnd ?? hospital.calling_end.slice(0, 5)} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Call days after discharge" name="callDays" hint={`Up to ${HospitalConstant.MAX_CALL_DAYS} different numbers from ${HospitalConstant.MIN_DAY} to ${HospitalConstant.MAX_DAY}, like 2, 7, 14.`} {...common}>
            <Input name="callDays" required inputMode="numeric" defaultValue={v.callDays ?? hospital.call_days.join(", ")} />
          </Field>
          <Field label="Call time" name="callTime" hint="Must be inside the calling hours." {...common}>
            <Input name="callTime" type="time" required defaultValue={v.callTime ?? hospital.call_time.slice(0, 5)} />
          </Field>
        </div>
        <Notice kind="note">{HospitalConstant.NOTE}</Notice>
      </fieldset>

      {state.error && !state.field && <Notice kind="error">{state.error}</Notice>}
      {state.ok && <Notice kind="success">{state.message}</Notice>}
      <SubmitButton pendingLabel="Saving…">Save settings</SubmitButton>
    </form>
  );
}
