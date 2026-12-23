"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { Session } from "@/lib/auth/session";
import { PhoneFailure } from "@/lib/phone/failure";
import { PhoneStaffService } from "@/lib/phone/staff";
import type { StaffCallResult } from "@/lib/phone/type";
import { PhoneUtil } from "@/lib/phone/util";

export async function readCallStatus(patientId: string): Promise<StaffCallResult> {
  try {
    const { db } = await Session.require();
    return { ok: true, info: (await PhoneStaffService.status(db, PhoneUtil.patientId(patientId))) ?? undefined };
  } catch (error) {
    return PhoneFailure.staff(error);
  }
}

export async function startCall(patientId: string, confirmHours: boolean): Promise<StaffCallResult> {
  try {
    const { db } = await Session.require();
    await PhoneStaffService.callNow(db, PhoneUtil.patientId(patientId), confirmHours);
    revalidatePath(`/patients/${patientId}`);
    return { ok: true, info: (await PhoneStaffService.status(db, patientId)) ?? undefined };
  } catch (error) {
    return PhoneFailure.staff(error);
  }
}

export async function cancelRinging(patientId: string, callId: string): Promise<StaffCallResult> {
  try {
    const { db, staff } = await Session.require();
    await PhoneStaffService.cancel(db, staff, PhoneUtil.callId(callId), PhoneUtil.patientId(patientId));
    revalidatePath(`/patients/${patientId}`);
    return { ok: true, info: (await PhoneStaffService.status(db, patientId)) ?? undefined };
  } catch (error) {
    return PhoneFailure.staff(error);
  }
}

export async function readPatientLink(patientId: string): Promise<StaffCallResult> {
  try {
    const { db, staff } = await Session.require();
    return { ok: true, link: await PhoneStaffService.link(db, staff, PhoneUtil.patientId(patientId), PhoneUtil.origin(await headers())) };
  } catch (error) {
    return PhoneFailure.staff(error);
  }
}

export async function makeNewLink(patientId: string): Promise<StaffCallResult> {
  try {
    const { db, staff } = await Session.require();
    await PhoneStaffService.replaceLink(db, staff, PhoneUtil.patientId(patientId));
    return { ok: true, info: (await PhoneStaffService.status(db, patientId)) ?? undefined };
  } catch (error) {
    return PhoneFailure.staff(error);
  }
}
