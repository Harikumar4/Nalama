import type { PostgrestError } from "@supabase/supabase-js";
import { NotAllowedError } from "@/lib/auth/error";
import { Session } from "@/lib/auth/session";
import { FormUtil } from "@/lib/form/util";
import { PatientAccess } from "@/lib/patient/access";
import { PatientPath } from "@/lib/patient/path";
import { PatientService } from "@/lib/patient/patient";
import { PatientUtil } from "@/lib/patient/util";
import { PlanConstant } from "@/lib/plan/constant";
import { PlanChangeError } from "@/lib/plan/error";
import type { PlanResult } from "@/lib/plan/type";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

type Reply = { data: string | boolean | null; error: PostgrestError | null };

export class PlanEdit {
  static async change(patientId: string, questionId: string | null, work: (db: Db) => PromiseLike<Reply>): Promise<PlanResult> {
    try {
      const { db } = await Session.require();
      if (!PatientUtil.isId(String(patientId))) throw new PlanChangeError(PlanConstant.MESSAGE.blocked);
      if (questionId !== null && !PatientUtil.isId(String(questionId))) throw new PlanChangeError(PlanConstant.MESSAGE.notReady);
      const { data, error } = await work(db);
      if (error?.message === "nalama:call_live") throw new PlanChangeError(PlanConstant.MESSAGE.live);
      if (error?.message === "nalama:bad_question") throw new PlanChangeError(PlanConstant.MESSAGE.text);
      SupabaseUtil.check(error);
      if (data === null || data === false) throw new PlanChangeError(questionId === null ? PlanConstant.MESSAGE.blocked : PlanConstant.MESSAGE.gone);
      PatientPath.revalidate(patientId);
      return { ok: true };
    } catch (error) {
      return PlanEdit.fail(error);
    }
  }

  static async allow(patientId: string): Promise<void> {
    const { staff, db } = await Session.require();
    if (!PatientUtil.isId(String(patientId))) throw new NotAllowedError(PlanConstant.MESSAGE.blocked);
    const patient = await PatientService.get(db, patientId);
    if (!PatientAccess.canEdit(staff, patient)) throw new NotAllowedError(PlanConstant.MESSAGE.blocked);
  }

  static fail(error: unknown): PlanResult {
    if (error instanceof PlanChangeError) return { error: error.message };
    return { error: FormUtil.fail(error).error };
  }
}
