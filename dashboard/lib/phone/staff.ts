import type { PostgrestError } from "@supabase/supabase-js";
import { NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { PatientNotFoundError } from "@/lib/patient/error";
import { PatientAccess } from "@/lib/patient/access";
import { PatientService } from "@/lib/patient/patient";
import { PhoneConstant } from "@/lib/phone/constant";
import { PhoneRefusedError } from "@/lib/phone/error";
import { RingBroadcast } from "@/lib/phone/broadcast";
import type { LiveCallInfo } from "@/lib/phone/type";
import { PhoneUtil } from "@/lib/phone/util";
import { DatabaseError, SupabaseConfigError } from "@/lib/supabase/error";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class PhoneStaffService {
  static async requireCarer(db: Db, staff: SessionStaff, patientId: string): Promise<void> {
    const patient = await PatientService.get(db, patientId);
    if (!PatientAccess.canEdit(staff, patient)) throw new NotAllowedError(PhoneConstant.MESSAGE.notAllowed);
  }

  static async status(db: Db, patientId: string): Promise<LiveCallInfo | null> {
    if (!PhoneConstant.enabled()) return null;
    const { data, error } = await db.rpc("live_call", { p_patient_id: patientId });
    SupabaseUtil.check(error);
    return PhoneUtil.live(data);
  }

  static async callNow(db: Db, patientId: string, confirmHours: boolean): Promise<void> {
    PhoneUtil.requireOn();
    const { error } = await db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: confirmHours });
    PhoneStaffService.check(error);
    await PhoneStaffService.tryWake(patientId);
  }

  static async cancel(db: Db, staff: SessionStaff, callId: string, patientId: string): Promise<boolean> {
    PhoneUtil.requireOn();
    await PhoneStaffService.requireCarer(db, staff, patientId);
    const { data: call, error: findError } = await db.from("calls").select("patient_id").eq("id", callId).maybeSingle();
    SupabaseUtil.check(findError);
    if (!call || call.patient_id !== patientId) throw new NotAllowedError(PhoneConstant.MESSAGE.notAllowed);
    const { data, error } = await db.rpc("cancel_call", { p_call_id: callId });
    PhoneStaffService.check(error);
    await PhoneStaffService.tryWake(patientId);
    return data === true;
  }

  static async link(db: Db, staff: SessionStaff, patientId: string, origin: string): Promise<string> {
    PhoneUtil.requireOn();
    await PhoneStaffService.requireCarer(db, staff, patientId);
    const { data, error } = await SupabaseAdmin.client().from("patients").select("link_token").eq("id", patientId).eq("hospital_id", staff.hospitalId).maybeSingle();
    SupabaseUtil.check(error);
    if (!data) throw new PatientNotFoundError();
    return `${origin}${PhoneConstant.PAGE_PATH}/${data.link_token}`;
  }

  static async replaceLink(db: Db, staff: SessionStaff, patientId: string): Promise<void> {
    PhoneUtil.requireOn();
    await PhoneStaffService.requireCarer(db, staff, patientId);
    const { error } = await db.rpc("replace_link", { p_patient_id: patientId });
    PhoneStaffService.check(error);
  }

  static async tryWake(patientId: string): Promise<void> {
    try {
      await PhoneStaffService.wake(patientId);
    } catch (error) {
      if (!(error instanceof DatabaseError || error instanceof PatientNotFoundError || error instanceof SupabaseConfigError)) throw error;
      console.error("[PhoneStaffService.tryWake] wake-up skipped | reason=%s", error.name);
    }
  }

  static async wake(patientId: string): Promise<void> {
    const { data, error } = await SupabaseAdmin.client().from("patients").select("ring_channel").eq("id", patientId).maybeSingle();
    SupabaseUtil.check(error);
    if (!data) throw new PatientNotFoundError();
    await RingBroadcast.wake(data.ring_channel);
  }

  static check(error: PostgrestError | null): void {
    if (!error) return;
    const messages: Record<string, string> = {
      "nalama:not_allowed": PhoneConstant.MESSAGE.notAllowed,
      "nalama:no_care_team": PhoneConstant.MESSAGE.noTeam,
      "nalama:blocked_number": PhoneConstant.MESSAGE.blocked,
      "nalama:call_in_progress": PhoneConstant.MESSAGE.live,
      "nalama:hospital_limit": PhoneConstant.MESSAGE.hospitalLimit,
      "nalama:daily_limit": PhoneConstant.MESSAGE.dailyLimit,
    };
    if (error.message === "nalama:outside_hours_confirm") {
      throw new PhoneRefusedError("Outside your calling hours.", "outside_hours");
    }
    const text = messages[error.message];
    if (text) throw new PhoneRefusedError(text);
    SupabaseUtil.check(error);
  }
}
