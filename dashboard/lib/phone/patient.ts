import type { PhoneAnswer, PhoneCheck, PhoneGrant, PhoneMode } from "@/lib/phone/type";
import { PhoneUtil } from "@/lib/phone/util";
import { TokenService } from "@/lib/livekit/token";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseUtil } from "@/lib/supabase/util";

export class PatientPhoneService {
  static async check(token: string, mode: PhoneMode): Promise<PhoneCheck> {
    PhoneUtil.requireOn();
    const { data, error } = await SupabaseAdmin.client().rpc("patient_check", { p_token: token, p_mode: mode });
    SupabaseUtil.check(error);
    return PhoneUtil.check(data);
  }

  static async answer(token: string, callId: string): Promise<{ answered: true; grant: PhoneGrant } | { answered: false; reason: "answered_elsewhere" | "ended" }> {
    PhoneUtil.requireOn();
    const { data, error } = await SupabaseAdmin.client().rpc("answer_call", { p_token: token, p_call_id: callId });
    SupabaseUtil.check(error);
    const reply: PhoneAnswer = PhoneUtil.answer(data);
    if (!reply.answered) return reply;
    return { answered: true, grant: await TokenService.issueForCall(reply.callId) };
  }

  static async decline(token: string, callId: string): Promise<boolean> {
    PhoneUtil.requireOn();
    const { data, error } = await SupabaseAdmin.client().rpc("decline_call", { p_token: token, p_call_id: callId });
    SupabaseUtil.check(error);
    return data === true;
  }

  static async rejoin(token: string, callId: string): Promise<PhoneGrant | null> {
    PhoneUtil.requireOn();
    const { data, error } = await SupabaseAdmin.client().rpc("rejoin_call", { p_token: token, p_call_id: callId });
    SupabaseUtil.check(error);
    const reply = PhoneUtil.record(data, "rejoin");
    if (reply.rejoin !== true) return null;
    return TokenService.issueForCall(callId);
  }

  static async hangUp(token: string, callId: string): Promise<boolean> {
    PhoneUtil.requireOn();
    const { data, error } = await SupabaseAdmin.client().rpc("hang_up_call", { p_token: token, p_call_id: callId });
    SupabaseUtil.check(error);
    return data === true;
  }
}
