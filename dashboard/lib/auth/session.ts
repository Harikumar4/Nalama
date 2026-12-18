import { redirect } from "next/navigation";
import { AuthConstant } from "@/lib/auth/constant";
import { NotAllowedError, NotSignedInError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { SupabaseServer } from "@/lib/supabase/server";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class Session {
  static async current(): Promise<{ staff: SessionStaff; db: Db } | null> {
    const db = await SupabaseServer.client();
    const { data } = await db.auth.getClaims();
    if (!data) return null;
    const { data: row, error } = await db
      .from("staff")
      .select("id, hospital_id, role, full_name, username")
      .eq("id", data.claims.sub)
      .maybeSingle();
    SupabaseUtil.check(error);
    if (!row || !AuthUtil.isRole(row.role)) return null;
    return {
      db,
      staff: { id: row.id, hospitalId: row.hospital_id, role: row.role, fullName: row.full_name, username: row.username },
    };
  }

  static async require(): Promise<{ staff: SessionStaff; db: Db }> {
    const current = await Session.current();
    if (!current) throw new NotSignedInError();
    return current;
  }

  static async requireAdmin(): Promise<{ staff: SessionStaff; db: Db }> {
    const current = await Session.require();
    if (current.staff.role !== "admin") throw new NotAllowedError();
    return current;
  }

  static async page(): Promise<{ staff: SessionStaff; db: Db }> {
    const current = await Session.current();
    if (!current) redirect(AuthConstant.LOGIN_PATH);
    return current;
  }

  static async adminPage(): Promise<{ staff: SessionStaff; db: Db } | null> {
    const current = await Session.page();
    return current.staff.role === "admin" ? current : null;
  }
}
