"use server";

import { after } from "next/server";
import { Session } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { FormUtil } from "@/lib/form/util";
import { PatientPath } from "@/lib/patient/path";
import { PatientUtil } from "@/lib/patient/util";
import { ResultConstant } from "@/lib/result/constant";
import { ResultService } from "@/lib/result/result";
import { ReviewService } from "@/lib/review/service";
import { CallService } from "@/lib/schedule/call";

export async function setCallLevel(patientId: string, callId: string, previous: FormState, form: FormData): Promise<FormState> {
  try {
    const { db } = await Session.require();
    if (!PatientUtil.isId(callId)) return { error: ResultConstant.MESSAGE.unknown };
    await ResultService.setLevel(db, callId, AuthUtil.text(form, "level", true, 10));
    PatientPath.revalidate(patientId);
    return { ok: true };
  } catch (error) {
    return FormUtil.fail(error);
  }
}

export async function retryReview(patientId: string, callId: string): Promise<FormState> {
  try {
    const { staff, db } = await Session.require();
    if (!PatientUtil.isId(callId)) return { error: ResultConstant.MESSAGE.unknown };
    const state = await ResultService.retryState(db, callId);
    if (!state) return { error: ResultConstant.MESSAGE.unknown };
    await CallService.requireCarer(db, staff, state.patientId);
    if (!state.allowed) return { error: ResultConstant.MESSAGE.cannotRead };
    after(async () => {
      await ReviewService.run(callId);
    });
    PatientPath.revalidate(patientId);
    return { ok: true, message: ResultConstant.MESSAGE.started };
  } catch (error) {
    return FormUtil.fail(error);
  }
}

export async function markCallSeen(patientId: string, callId: string): Promise<void> {
  const { db } = await Session.require();
  if (!PatientUtil.isId(callId)) return;
  if (await ResultService.markSeen(db, callId)) PatientPath.revalidate(patientId);
}
