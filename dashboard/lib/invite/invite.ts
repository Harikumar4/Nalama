import { InviteInvalidError, NotAllowedError, UsernameTakenError } from "@/lib/auth/error";
import { SignupService } from "@/lib/auth/signup";
import type { InviteRole, SessionStaff } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { InviteConstant } from "@/lib/invite/constant";
import type { ConsumedInvite, OpenInvite, StaffMember } from "@/lib/invite/type";
import { InviteUtil } from "@/lib/invite/util";
import { DatabaseError } from "@/lib/supabase/error";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class InviteService {
  static async createJoin(admin: SessionStaff, db: Db, role: InviteRole, fullName: string): Promise<string> {
    const token = InviteUtil.token();
    const { error } = await db.from("invites").insert({
      hospital_id: admin.hospitalId,
      purpose: "join",
      role,
      full_name: fullName,
      token_hash: await InviteUtil.hash(token),
      created_by: admin.id,
      expires_at: InviteUtil.expiry(),
    });
    SupabaseUtil.check(error);
    return `${InviteConstant.JOIN_PATH}/${token}`;
  }

  static async createReset(admin: SessionStaff, db: Db, staffId: string): Promise<string> {
    const { data: member, error: readError } = await db
      .from("staff")
      .select("id, role, full_name")
      .eq("id", staffId)
      .eq("hospital_id", admin.hospitalId)
      .maybeSingle();
    SupabaseUtil.check(readError);
    if (!member || (member.role !== "doctor" && member.role !== "nurse")) {
      throw new NotAllowedError("Reset links are for doctors and nurses of your hospital.");
    }
    const token = InviteUtil.token();
    const { error } = await db.from("invites").insert({
      hospital_id: admin.hospitalId,
      purpose: "reset",
      role: member.role,
      full_name: member.full_name,
      staff_id: member.id,
      token_hash: await InviteUtil.hash(token),
      created_by: admin.id,
      expires_at: InviteUtil.expiry(),
    });
    SupabaseUtil.check(error);
    return `${InviteConstant.RESET_PATH}/${token}`;
  }

  static async peek(token: string): Promise<ConsumedInvite | null> {
    if (!InviteUtil.looksValid(token)) return null;
    const admin = SupabaseAdmin.client();
    const { data, error } = await admin
      .from("invites")
      .select("id, hospital_id, purpose, role, full_name, staff_id")
      .eq("token_hash", await InviteUtil.hash(token))
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    SupabaseUtil.check(error);
    return data ? InviteService.shape(data) : null;
  }

  static async acceptJoin(token: string, username: string, password: string): Promise<string> {
    const admin = SupabaseAdmin.client();
    const invite = await InviteService.consume(admin, token);
    if (invite.purpose !== "join") {
      await InviteService.release(admin, invite.id);
      throw new InviteInvalidError();
    }
    let userId: string | null = null;
    try {
      userId = await SignupService.createLogin(admin, username, password);
      const { error } = await admin.from("staff").insert({
        id: userId,
        hospital_id: invite.hospitalId,
        role: invite.role,
        full_name: invite.fullName,
        username,
      });
      SupabaseUtil.check(error);
      return userId;
    } catch (error) {
      if (userId) await admin.auth.admin.deleteUser(userId);
      await InviteService.release(admin, invite.id);
      if (error instanceof DatabaseError && error.code === "23505") throw new UsernameTakenError();
      throw error;
    }
  }

  static async acceptReset(token: string, password: string): Promise<string> {
    const admin = SupabaseAdmin.client();
    const invite = await InviteService.consume(admin, token);
    if (invite.purpose !== "reset" || !invite.staffId) {
      await InviteService.release(admin, invite.id);
      throw new InviteInvalidError();
    }
    const { data: member, error: readError } = await admin
      .from("staff")
      .select("username, is_active")
      .eq("id", invite.staffId)
      .maybeSingle();
    SupabaseUtil.check(readError);
    if (!member || !member.is_active) throw new InviteInvalidError();
    const { error } = await admin.auth.admin.updateUserById(invite.staffId, { password });
    if (error) {
      await InviteService.release(admin, invite.id);
      SupabaseUtil.checkAuth(error);
    }
    return member.username;
  }

  static async deactivate(admin: SessionStaff, db: Db, staffId: string): Promise<void> {
    const { data: member, error: readError } = await db
      .from("staff")
      .select("id, role")
      .eq("id", staffId)
      .eq("hospital_id", admin.hospitalId)
      .maybeSingle();
    SupabaseUtil.check(readError);
    if (!member || member.role === "admin") throw new NotAllowedError("Only doctors and nurses can be switched off.");
    const service = SupabaseAdmin.client();
    const { error } = await service.from("staff").update({ is_active: false }).eq("id", staffId);
    SupabaseUtil.check(error);
    const { error: banError } = await service.auth.admin.updateUserById(staffId, {
      ban_duration: InviteConstant.BAN_DURATION,
    });
    SupabaseUtil.checkAuth(banError);
  }

  static async list(db: Db): Promise<{ staff: StaffMember[]; invites: OpenInvite[] }> {
    const [staffResult, inviteResult] = await Promise.all([
      db.from("staff").select("id, role, full_name, username, is_active").order("role").order("full_name"),
      db
        .from("invites")
        .select("id, purpose, role, full_name, expires_at")
        .is("used_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("expires_at"),
    ]);
    SupabaseUtil.check(staffResult.error);
    SupabaseUtil.check(inviteResult.error);
    return {
      staff: (staffResult.data ?? []).map((row) => ({
        id: row.id,
        role: row.role,
        fullName: row.full_name,
        username: row.username,
        isActive: row.is_active,
      })),
      invites: (inviteResult.data ?? []).map((row) => ({
        id: row.id,
        purpose: row.purpose === "reset" ? "reset" : "join",
        role: row.role,
        fullName: row.full_name,
        expiresAt: row.expires_at,
      })),
    };
  }

  static async consume(admin: Db, token: string): Promise<ConsumedInvite> {
    if (!InviteUtil.looksValid(token)) throw new InviteInvalidError();
    const { data, error } = await admin.rpc("consume_invite", { p_token_hash: await InviteUtil.hash(token) });
    SupabaseUtil.check(error);
    if (!data || !data.id) throw new InviteInvalidError();
    return InviteService.shape(data);
  }

  static async release(admin: Db, inviteId: string): Promise<void> {
    const { error } = await admin.from("invites").update({ used_at: null }).eq("id", inviteId);
    SupabaseUtil.check(error);
  }

  static shape(row: {
    id: string;
    hospital_id: string;
    purpose: string;
    role: string;
    full_name: string;
    staff_id: string | null;
  }): ConsumedInvite {
    return {
      id: row.id,
      hospitalId: row.hospital_id,
      purpose: row.purpose === "reset" ? "reset" : "join",
      role: AuthUtil.inviteRole(row.role),
      fullName: row.full_name,
      staffId: row.staff_id,
    };
  }
}
