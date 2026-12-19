"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field } from "@/components/ui/Field";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useFormKey } from "@/components/ui/useFormKey";
import { AuthConstant } from "@/lib/auth/constant";
import type { FormState } from "@/lib/auth/type";
import { FormMany } from "@/lib/form/many";
import type { StaffOption, TopicOption } from "@/lib/patient/type";
import { UiConstant } from "@/lib/ui/constant";

export type PatientFormValues = Record<string, string>;

export function PatientForm({
  action,
  values,
  surgeries,
  conditions,
  chosenConditions,
  doctors,
  nurses,
  canAssign,
  showNotes,
  expectedUpdatedAt,
  reloadHref,
}: {
  action: (previous: FormState, form: FormData) => Promise<FormState>;
  values: PatientFormValues;
  surgeries: TopicOption[];
  conditions: TopicOption[];
  chosenConditions: string[];
  doctors: StaffOption[];
  nurses: StaffOption[];
  canAssign: boolean;
  showNotes: boolean;
  expectedUpdatedAt: string;
  reloadHref: string;
}) {
  const [state, run] = useActionState<FormState, FormData>(action, {});
  const value = (name: string): string => state.values?.[name] ?? values[name] ?? "";
  const ticked = new Set(state.values ? FormMany.split(state.values.conditionIds) : chosenConditions);
  const formKey = useFormKey(state);
  return (
    <form key={formKey} action={run} className={`${UiConstant.CARD} space-y-5`}>
      <input type="hidden" name="expectedUpdatedAt" value={expectedUpdatedAt} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Patient name" name="fullName" error={state.error} errorField={state.field}>
          <Input name="fullName" required maxLength={120} defaultValue={value("fullName")} />
        </Field>
        <Field label="Phone number" name="phone" hint="Mobile number, digits only." error={state.error} errorField={state.field}>
          <Input name="phone" inputMode="tel" required maxLength={30} defaultValue={value("phone")} />
        </Field>
        <Field label="Surgery" name="surgeryName" hint="Pick one from the list or type a new one." error={state.error} errorField={state.field}>
          <Input name="surgeryName" required list="surgery-options" maxLength={120} defaultValue={value("surgeryName")} />
          <datalist id="surgery-options">
            {surgeries.map((topic) => (
              <option key={topic.id} value={topic.name} />
            ))}
          </datalist>
        </Field>
        <Field label="Discharge date" name="dischargeDate" error={state.error} errorField={state.field}>
          <Input type="date" name="dischargeDate" required defaultValue={value("dischargeDate")} />
        </Field>
        <Field label="Surgery date" name="surgeryDate" hint="Optional." error={state.error} errorField={state.field}>
          <Input type="date" name="surgeryDate" defaultValue={value("surgeryDate")} />
        </Field>
        <Field label="Call language" name="language" error={state.error} errorField={state.field}>
          <Select name="language" defaultValue={value("language")}>
            <option value="">Hospital default</option>
            {AuthConstant.LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {AuthConstant.LANGUAGE_LABEL[code]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Doctor" name="doctorId" hint={canAssign ? undefined : "Only the admin changes this."} error={state.error} errorField={state.field}>
          <Select name="doctorId" defaultValue={value("doctorId")} disabled={!canAssign}>
            <option value="">No doctor yet</option>
            {doctors.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nurse" name="nurseId" hint={canAssign ? "No calls are made until a doctor and a nurse are both attached." : "Only the admin changes this."} error={state.error} errorField={state.field}>
          <Select name="nurseId" defaultValue={value("nurseId")} disabled={!canAssign}>
            <option value="">No nurse yet</option>
            {nurses.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Age" name="age" hint="Optional." error={state.error} errorField={state.field}>
          <Input name="age" inputMode="numeric" maxLength={3} defaultValue={value("age")} />
        </Field>
        <Field label="Gender" name="gender" hint="Optional." error={state.error} errorField={state.field}>
          <Select name="gender" defaultValue={value("gender")}>
            <option value="">Not given</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Hospital's patient ID" name="hospitalPatientNo" hint="Optional." error={state.error} errorField={state.field}>
          <Input name="hospitalPatientNo" maxLength={60} defaultValue={value("hospitalPatientNo")} />
        </Field>
      </div>
      <Field label="Medicines" name="medicines" hint="Optional." error={state.error} errorField={state.field}>
        <Textarea name="medicines" maxLength={1000} defaultValue={value("medicines")} />
      </Field>
      <fieldset>
        <legend className="text-[13px] font-semibold text-ink">Conditions</legend>
        {conditions.length > 0 && (
          <div className="mt-2 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {conditions.map((topic) => (
              <label key={topic.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="conditionIds" value={topic.id} defaultChecked={ticked.has(topic.id)} />
                {topic.name}
              </label>
            ))}
          </div>
        )}
        <div className="mt-3">
          <Field label="Other conditions" name="newConditions" hint="Separate several with commas. New ones are added to your list." error={state.error} errorField={state.field}>
            <Input name="newConditions" maxLength={500} defaultValue={value("newConditions")} />
          </Field>
        </div>
      </fieldset>
      {showNotes && (
        <Field label="Notes for Asha" name="notes" hint="Asked about at every call. Optional." error={state.error} errorField={state.field}>
          <Textarea name="notes" maxLength={1000} defaultValue={value("notes")} />
        </Field>
      )}
      {state.error && !state.field && <Notice kind="error">{state.error}</Notice>}
      {state.error && state.error.startsWith("Someone else changed") && (
        <a href={reloadHref} className={UiConstant.BUTTON_QUIET}>
          Reload this patient
        </a>
      )}
      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingLabel="Saving…">Save patient</SubmitButton>
        <Link href="/patients" className={UiConstant.BUTTON_QUIET}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
