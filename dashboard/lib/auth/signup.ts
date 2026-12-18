import { UsernameTakenError } from "@/lib/auth/error";
import type { SignupInput } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { AuthProviderError, DatabaseError } from "@/lib/supabase/error";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class SignupService {
  static async create(input: SignupInput): Promise<{ hospitalId: string; adminId: string }> {
    const admin = SupabaseAdmin.client();
    const adminId = await SignupService.createLogin(admin, input.username, input.password);
    try {
      const { data, error } = await admin.rpc("create_hospital_with_admin", {
        p_admin_id: adminId,
        p_admin_name: input.adminName,
        p_username: input.username,
        p_recovery_email: input.recoveryEmail,
        p_hospital_name: input.hospitalName,
        p_city: input.city,
        p_phone: input.phone,
        p_emergency_phone: input.emergencyPhone,
        p_default_language: input.defaultLanguage,
        p_calling_start: input.callingStart,
        p_calling_end: input.callingEnd,
      });
      SupabaseUtil.check(error);
      if (!data) throw new DatabaseError("no_result", "The hospital was not created.");
      return { hospitalId: data, adminId };
    } catch (error) {
      await admin.auth.admin.deleteUser(adminId);
      if (error instanceof DatabaseError && error.code === "23505") throw new UsernameTakenError();
      throw error;
    }
  }

  static async createLogin(admin: Db, username: string, password: string): Promise<string> {
    const { data, error } = await admin.auth.admin.createUser({
      email: AuthUtil.emailFor(username),
      password,
      email_confirm: true,
      user_metadata: { username },
    });
    if (error) {
      if (error.code === "email_exists") throw new UsernameTakenError();
      throw new AuthProviderError(error.code ?? "unknown", error.message);
    }
    return data.user.id;
  }
}
