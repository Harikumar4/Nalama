import { createClient } from "@supabase/supabase-js";
import { SupabaseConstant } from "@/lib/supabase/constant";
import type { Database } from "@/lib/supabase/database";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class SupabaseAdmin {
  static client(): Db {
    return createClient<Database>(
      SupabaseUtil.requireEnv(SupabaseConstant.ENV_URL),
      SupabaseUtil.requireEnv(SupabaseConstant.ENV_SECRET_KEY),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
}
