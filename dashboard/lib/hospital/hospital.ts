import type { Db, Row } from "@/lib/supabase/type";
import { DatabaseError } from "@/lib/supabase/error";
import { SupabaseUtil } from "@/lib/supabase/util";

export class HospitalService {
  static async get(db: Db): Promise<Row<"hospitals">> {
    const { data, error } = await db.from("hospitals").select("*").maybeSingle();
    SupabaseUtil.check(error);
    if (!data) throw new DatabaseError("no_hospital", "Your hospital could not be read.");
    return data;
  }
}
