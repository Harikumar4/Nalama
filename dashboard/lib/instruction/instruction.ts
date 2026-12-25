import { InvalidInputError, NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { InstructionConstant } from "@/lib/instruction/constant";
import { InstructionChangeError } from "@/lib/instruction/error";
import type { InstructionItem, InstructionScope, PatientInstructions } from "@/lib/instruction/type";
import { PatientAccess } from "@/lib/patient/access";
import { PatientService } from "@/lib/patient/patient";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class InstructionService {
  static async forPatient(db: Db, patientId: string): Promise<PatientInstructions> {
    const { data, error } = await db
      .from("instructions")
      .select("id, scope, text, created_at, used_in_call_id, from_call_id, quote, writer:staff!instructions_written_by_same_hospital_fk(full_name)")
      .eq("patient_id", patientId)
      .is("removed_at", null)
      .order("created_at");
    SupabaseUtil.check(error);
    const result: PatientInstructions = { nextCall: [], everyCall: [], used: [] };
    for (const row of data ?? []) {
      const item: InstructionItem = { id: row.id, text: row.text, createdAt: row.created_at, writerName: row.writer?.full_name ?? null, usedInCallId: row.used_in_call_id, fromCall: row.from_call_id !== null, quote: row.quote };
      if (row.scope === "every_call") result.everyCall.push(item);
      else if (row.used_in_call_id) result.used.push(item);
      else result.nextCall.push(item);
    }
    return result;
  }

  static scope(value: string): InstructionScope {
    const found = InstructionConstant.SCOPES.find((scope) => scope === value);
    if (!found) throw new InvalidInputError("text", "Choose which box this note belongs in.");
    return found;
  }

  static text(value: string): string {
    const text = value.replace(/\s+/g, " ").trim();
    if (!text) throw new InvalidInputError("text", "Write the note first.");
    if (text.length > InstructionConstant.MAX_LENGTH) throw new InvalidInputError("text", `Keep a note to ${InstructionConstant.MAX_LENGTH} characters or fewer.`);
    return text;
  }

  static async add(db: Db, staff: SessionStaff, patientId: string, scope: InstructionScope, text: string): Promise<void> {
    const patient = await PatientService.get(db, patientId);
    if (!PatientAccess.canEdit(staff, patient)) throw new NotAllowedError(InstructionConstant.MESSAGE.blocked);
    const { data, error } = await db
      .from("instructions")
      .insert({ hospital_id: staff.hospitalId, patient_id: patientId, scope, text, written_by: staff.id })
      .select("id");
    if (error?.code === "42501") throw new NotAllowedError(InstructionConstant.MESSAGE.blocked);
    SupabaseUtil.check(error);
    if (!data?.length) throw new NotAllowedError(InstructionConstant.MESSAGE.blocked);
  }

  static async remove(db: Db, staff: SessionStaff, instructionId: string): Promise<void> {
    const found = await db.from("instructions").select("patient_id").eq("id", instructionId).maybeSingle();
    SupabaseUtil.check(found.error);
    if (!found.data) throw new InstructionChangeError(InstructionConstant.MESSAGE.unknown);
    const patient = await PatientService.get(db, found.data.patient_id);
    if (!PatientAccess.canEdit(staff, patient)) throw new NotAllowedError(InstructionConstant.MESSAGE.blocked);
    const { data, error } = await db
      .from("instructions")
      .update({ removed_at: new Date().toISOString() })
      .eq("id", instructionId)
      .is("removed_at", null)
      .is("used_in_call_id", null)
      .select("id");
    SupabaseUtil.check(error);
    if (!data?.length) throw new InstructionChangeError(InstructionConstant.MESSAGE.gone);
  }
}
