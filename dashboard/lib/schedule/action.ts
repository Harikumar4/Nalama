"use server";

import type { FormState } from "@/lib/auth/type";
import { FormUtil } from "@/lib/form/util";
import { HospitalService } from "@/lib/hospital/hospital";
import { Session } from "@/lib/auth/session";
import { PatientPath } from "@/lib/patient/path";
import { CallService } from "@/lib/schedule/call";
import { ScheduleForm } from "@/lib/schedule/form";

export async function addCall(patientId: string, previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  try {
    const { staff, db } = await Session.require();
    const hospital = await HospitalService.get(db);
    await CallService.add(db, staff, hospital, patientId, ScheduleForm.when(form));
    PatientPath.revalidate(patientId);
    return { ok: true };
  } catch (error) {
    return FormUtil.fail(error, values);
  }
}

export async function moveCall(patientId: string, callId: string, previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  try {
    const { staff, db } = await Session.require();
    const hospital = await HospitalService.get(db);
    await CallService.move(db, staff, hospital, callId, ScheduleForm.expectation(form), ScheduleForm.when(form));
    PatientPath.revalidate(patientId);
    return { ok: true };
  } catch (error) {
    return FormUtil.fail(error, values);
  }
}

export async function cancelCall(patientId: string, callId: string, previous: FormState, form: FormData): Promise<FormState> {
  try {
    const { staff, db } = await Session.require();
    await CallService.cancel(db, staff, callId, ScheduleForm.expectation(form));
    PatientPath.revalidate(patientId);
    return { ok: true };
  } catch (error) {
    return FormUtil.fail(error);
  }
}
