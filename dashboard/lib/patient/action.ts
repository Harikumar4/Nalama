"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { Session } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/type";
import { FormUtil } from "@/lib/form/util";
import { HospitalService } from "@/lib/hospital/hospital";
import { PatientForm } from "@/lib/patient/form";
import { ImportService } from "@/lib/patient/importer";
import { PatientPath } from "@/lib/patient/path";
import { PatientService } from "@/lib/patient/patient";
import { PlanService } from "@/lib/plan/plan";
import type { ImportPreview, ImportResult, Mapping, SheetRow, TopicChoice } from "@/lib/patient/type";

export type ImportState = { preview?: ImportPreview; result?: ImportResult; error?: string };

export async function previewImport(rows: SheetRow[], mapping: Mapping): Promise<ImportState> {
  try {
    const { db } = await Session.requireAdmin();
    const missing = ImportService.missing(mapping);
    if (missing.length) return { error: `Match these columns first: ${missing.join(", ")}.` };
    return { preview: await ImportService.preview(db, rows, mapping) };
  } catch (error) {
    return { error: FormUtil.fail(error).error };
  }
}

export async function commitImport(rows: SheetRow[], mapping: Mapping, choices: TopicChoice[]): Promise<ImportState> {
  try {
    const { db } = await Session.requireAdmin();
    const missing = ImportService.missing(mapping);
    if (missing.length) return { error: `Match these columns first: ${missing.join(", ")}.` };
    const hospital = await HospitalService.get(db);
    const result = await ImportService.commit(db, hospital, rows, mapping, choices);
    revalidatePath("/patients");
    return { result };
  } catch (error) {
    return { error: FormUtil.fail(error).error };
  }
}

export async function addPatient(previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  let saved: { id: string };
  try {
    const { db } = await Session.requireAdmin();
    const parsed = PatientForm.read(form);
    const hospital = await HospitalService.get(db);
    saved = await PatientService.save(db, hospital, { patientId: null, expectedUpdatedAt: null, draft: parsed.draft, conditionIds: parsed.conditionIds, doctorId: parsed.doctorId, nurseId: parsed.nurseId });
    revalidatePath("/patients");
  } catch (error) {
    return FormUtil.fail(error, values);
  }
  redirect(`/patients/${saved.id}`);
}

export async function editPatient(id: string, previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  try {
    const { db } = await Session.require();
    const parsed = PatientForm.read(form);
    const hospital = await HospitalService.get(db);
    await PatientService.save(db, hospital, { patientId: id, expectedUpdatedAt: parsed.expectedUpdatedAt, draft: parsed.draft, conditionIds: parsed.conditionIds, doctorId: parsed.doctorId, nurseId: parsed.nurseId });
    after(() => PlanService.refresh(id));
    revalidatePath("/patients");
    PatientPath.revalidate(id);
  } catch (error) {
    return FormUtil.fail(error, values);
  }
  redirect(`/patients/${id}`);
}
