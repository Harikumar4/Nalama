import type { AuthError, PostgrestError } from "@supabase/supabase-js";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { AuthProviderError, DatabaseError, SupabaseConfigError } from "@/lib/supabase/error";

export class SupabaseUtil {
  static requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) throw new SupabaseConfigError(name);
    return value;
  }

  static check(error: PostgrestError | null): void {
    if (error) throw new DatabaseError(error.code, error.message);
  }

  static checkAuth(error: AuthError | null): void {
    if (error) throw new AuthProviderError(error.code ?? String(error.status ?? "unknown"), error.message);
  }

  static async readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += SupabaseConstant.PAGE_SIZE) {
      const { data, error } = await page(from, from + SupabaseConstant.PAGE_SIZE - 1);
      SupabaseUtil.check(error);
      rows.push(...(data ?? []));
      if (!data || data.length < SupabaseConstant.PAGE_SIZE) return rows;
    }
  }
}
