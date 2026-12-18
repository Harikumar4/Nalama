import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/database";
import { SupabaseConfigError } from "@/lib/supabase/error";
import type { Db } from "@/lib/supabase/type";

export class SupabaseBrowser {
  static client(): Db {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url) throw new SupabaseConfigError("NEXT_PUBLIC_SUPABASE_URL");
    if (!key) throw new SupabaseConfigError("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    return createBrowserClient<Database>(url, key);
  }
}
