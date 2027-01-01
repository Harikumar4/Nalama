import { PlanShape } from "@/lib/plan/shape";
import type { PlanClaim, PlanSaved } from "@/lib/plan/type";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseConstant } from "@/lib/supabase/constant";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class PlanStore {
  constructor(private readonly db: Db) {}

  static admin(): PlanStore {
    return new PlanStore(SupabaseAdmin.client());
  }

  async claim(patientId: string): Promise<PlanClaim> {
    const { data, error } = await this.db.rpc("claim_plan", { p_patient_id: patientId });
    SupabaseUtil.check(error);
    return PlanShape.claim(data);
  }

  async save(patientId: string, attempt: number, version: number, plan: PlanSaved): Promise<boolean> {
    const { data, error } = await this.db.rpc("save_plan", { p_patient_id: patientId, p_attempt: attempt, p_version: version, p_plan: plan });
    SupabaseUtil.check(error);
    return data === true;
  }

  async fail(patientId: string, attempt: number): Promise<boolean> {
    const { data, error } = await this.db.rpc("fail_plan", { p_patient_id: patientId, p_attempt: attempt });
    SupabaseUtil.check(error);
    return data === true;
  }

  async download(storagePath: string): Promise<Uint8Array | null> {
    const { data, error } = await this.db.storage.from(SupabaseConstant.BUCKET).download(storagePath);
    return error || !data ? null : new Uint8Array(await data.arrayBuffer());
  }

  async patientOfCall(callId: string): Promise<string | null> {
    const { data, error } = await this.db.from("calls").select("patient_id").eq("id", callId).maybeSingle();
    SupabaseUtil.check(error);
    return data?.patient_id ?? null;
  }
}
