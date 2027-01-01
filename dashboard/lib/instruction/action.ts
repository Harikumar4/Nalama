"use server";

import { after } from "next/server";
import { Session } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { FormUtil } from "@/lib/form/util";
import { InstructionService } from "@/lib/instruction/instruction";
import { PatientPath } from "@/lib/patient/path";
import { PlanService } from "@/lib/plan/plan";

export async function addInstruction(patientId: string, scope: string, previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  try {
    const { staff, db } = await Session.require();
    const text = InstructionService.text(AuthUtil.text(form, "text", true, 2000));
    await InstructionService.add(db, staff, patientId, InstructionService.scope(scope), text);
    after(() => PlanService.refresh(patientId));
    PatientPath.revalidate(patientId);
    return { ok: true };
  } catch (error) {
    return FormUtil.fail(error, values);
  }
}

export async function removeInstruction(patientId: string, instructionId: string): Promise<FormState> {
  try {
    const { staff, db } = await Session.require();
    await InstructionService.remove(db, staff, instructionId);
    after(() => PlanService.refresh(patientId));
    PatientPath.revalidate(patientId);
    return { ok: true };
  } catch (error) {
    return FormUtil.fail(error);
  }
}
