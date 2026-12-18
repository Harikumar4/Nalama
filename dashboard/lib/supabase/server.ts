import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { SupabaseConstant } from "@/lib/supabase/constant";
import type { Database } from "@/lib/supabase/database";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class SupabaseServer {
  static async client(): Promise<Db> {
    await io();
    const store = await cookies();
    return createServerClient<Database>(
      SupabaseUtil.requireEnv(SupabaseConstant.ENV_URL),
      SupabaseUtil.requireEnv(SupabaseConstant.ENV_PUBLISHABLE_KEY),
      {
        cookies: {
          getAll: () => store.getAll(),
          setAll: (list) => {
            try {
              for (const cookie of list) store.set(cookie.name, cookie.value, cookie.options);
            } catch (error) {
              if (!(error instanceof Error)) throw error;
            }
          },
        },
      },
    );
  }
}
