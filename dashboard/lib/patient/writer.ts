import type { PostgrestError } from "@supabase/supabase-js";
import { PatientSaveError } from "@/lib/patient/error";
import type { PatientDraft, TopicChoice } from "@/lib/patient/type";
import { ScheduleUtil } from "@/lib/schedule/util";
import type { Db, Row } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export type ImportItem = { row: number; draft: PatientDraft; doctorId: string | null; nurseId: string | null };

export type SaveInput = {
  patientId: string | null;
  expectedUpdatedAt: string | null;
  draft: PatientDraft;
  conditionIds: string[];
  doctorId: string | null;
  nurseId: string | null;
};

export class PatientWriter {
  static async importMany(db: Db, hospital: Row<"hospitals">, items: ImportItem[], choices: TopicChoice[], now: Date): Promise<{ added: number; updated: number }> {
    const rows = items.map((item) => ({
      row_no: item.row,
      full_name: item.draft.fullName,
      phone: item.draft.phone,
      surgery_name: item.draft.surgeryName,
      discharge_date: item.draft.dischargeDate,
      surgery_date: item.draft.surgeryDate,
      language: item.draft.language,
      doctor_id: item.doctorId,
      nurse_id: item.nurseId,
      age: item.draft.age,
      gender: item.draft.gender,
      medicines: item.draft.medicines,
      hospital_patient_no: item.draft.hospitalPatientNo,
      condition_names: item.draft.conditionNames,
      notes: item.draft.notes,
      plan: PatientWriter.plan(hospital, item.draft.dischargeDate, now),
    }));
    const picked = choices.map((choice) => ({ kind: choice.kind, name: choice.name, topic_id: choice.topicId }));
    const { data, error } = await db.rpc("import_patients", { p_rows: rows, p_choices: picked });
    PatientWriter.check(error);
    const result = data as { added: number; updated: number };
    return { added: result.added, updated: result.updated };
  }

  static async saveOne(db: Db, hospital: Row<"hospitals">, input: SaveInput, now = new Date()): Promise<{ id: string; outcome: "added" | "updated" }> {
    const draft = input.draft;
    const { data, error } = await db.rpc("save_patient", {
      p_patient_id: input.patientId,
      p_expected_updated_at: input.expectedUpdatedAt,
      p_full_name: draft.fullName,
      p_phone: draft.phone,
      p_surgery_name: draft.surgeryName,
      p_discharge_date: draft.dischargeDate,
      p_surgery_date: draft.surgeryDate,
      p_language: draft.language,
      p_doctor_id: input.doctorId,
      p_nurse_id: input.nurseId,
      p_age: draft.age,
      p_gender: draft.gender,
      p_medicines: draft.medicines,
      p_hospital_patient_no: draft.hospitalPatientNo,
      p_condition_ids: input.conditionIds,
      p_condition_names: draft.conditionNames,
      p_notes: draft.notes,
      p_plan: PatientWriter.plan(hospital, draft.dischargeDate, now),
    });
    PatientWriter.check(error);
    return data as { id: string; outcome: "added" | "updated" };
  }

  static plan(hospital: Row<"hospitals">, dischargeDate: string, now: Date): string[] {
    return ScheduleUtil.plan(dischargeDate, hospital.call_days, hospital.call_time, now).map((instant) => instant.toISOString());
  }

  static check(error: PostgrestError | null): void {
    if (!error) return;
    const reasons: Record<string, string> = {
      "nalama:stale": "Someone else changed this patient while you were editing. Nothing was saved. Reload the page to see their changes.",
      "nalama:duplicate_patient": "A patient with this phone number and name is already in your list.",
      "nalama:not_allowed": "You're not allowed to do that.",
      "nalama:not_found": "That patient isn't in your hospital.",
      "nalama:unknown_topic": "A surgery or condition in this import is no longer in your list. Check the preview again.",
      "nalama:too_many_rows": "Too many rows in one import.",
      "nalama:bad_phone": "The phone number must be an Indian mobile: 10 digits starting with 6, 7, 8 or 9.",
      "nalama:bad_choice": "One of the surgery or condition choices wasn't understood.",
    };
    const reason = reasons[error.message];
    if (reason) throw new PatientSaveError(reason);
    SupabaseUtil.check(error);
  }
}
