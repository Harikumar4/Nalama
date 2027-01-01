"use server";

import { after } from "next/server";
import { PatientPath } from "@/lib/patient/path";
import { PlanEdit } from "@/lib/plan/edit";
import { PlanService } from "@/lib/plan/plan";
import type { PlanResult } from "@/lib/plan/type";

export async function addQuestion(patientId: string, text: string): Promise<PlanResult> {
  return PlanEdit.change(patientId, null, (db) => db.rpc("add_next_question", { p_patient_id: patientId, p_text: String(text) }));
}

export async function changeQuestion(patientId: string, questionId: string, text: string): Promise<PlanResult> {
  return PlanEdit.change(patientId, questionId, (db) => db.rpc("change_next_question", { p_id: questionId, p_text: String(text) }));
}

export async function removeQuestion(patientId: string, questionId: string): Promise<PlanResult> {
  return PlanEdit.change(patientId, questionId, (db) => db.rpc("remove_next_question", { p_id: questionId }));
}

export async function undoQuestion(patientId: string, questionId: string): Promise<PlanResult> {
  return PlanEdit.change(patientId, questionId, (db) => db.rpc("undo_next_question", { p_id: questionId }));
}

export async function retryPlan(patientId: string): Promise<PlanResult> {
  try {
    await PlanEdit.allow(patientId);
    after(() => PlanService.refresh(patientId));
    PatientPath.revalidate(patientId);
    return { ok: true };
  } catch (error) {
    return PlanEdit.fail(error);
  }
}
