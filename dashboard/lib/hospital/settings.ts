import { NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import type { SettingsInput } from "@/lib/hospital/type";
import { ScheduleUtil } from "@/lib/schedule/util";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class SettingsService {
  static async save(db: Db, staff: SessionStaff, input: SettingsInput, now = new Date()): Promise<{ outside: number }> {
    if (staff.role !== "admin") throw new NotAllowedError();
    const { data, error } = await db
      .from("hospitals")
      .update({
        name: input.name,
        city: input.city,
        phone: input.phone,
        emergency_phone: input.emergencyPhone,
        default_language: input.defaultLanguage,
        calling_start: input.callingStart,
        calling_end: input.callingEnd,
        call_days: input.callDays,
        call_time: input.callTime,
      })
      .eq("id", staff.hospitalId)
      .select("id");
    SupabaseUtil.check(error);
    if (!data?.length) throw new NotAllowedError("Your settings were not saved. Only the admin of this hospital can change them.");
    return { outside: await SettingsService.outside(db, input.callingStart, input.callingEnd, now) };
  }

  static async outside(db: Db, start: string, end: string, now: Date): Promise<number> {
    const upcoming = await SupabaseUtil.readAll((from, to) =>
      db.from("calls").select("id, scheduled_at").eq("status", "scheduled").gte("scheduled_at", now.toISOString()).order("id").range(from, to),
    );
    return upcoming.filter((call) => !ScheduleUtil.insideHours(ScheduleUtil.local(new Date(call.scheduled_at)).time, start, end)).length;
  }
}
