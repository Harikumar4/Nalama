import { LoginFailedError } from "@/lib/auth/error";
import { AuthUtil } from "@/lib/auth/util";
import { AuthProviderError } from "@/lib/supabase/error";
import { SupabaseServer } from "@/lib/supabase/server";
import { SupabaseUtil } from "@/lib/supabase/util";

export class LoginService {
  static async signIn(username: string, password: string): Promise<void> {
    const db = await SupabaseServer.client();
    const { error } = await db.auth.signInWithPassword({ email: AuthUtil.emailFor(username), password });
    if (error) {
      if (error.code === "invalid_credentials" || error.status === 400) throw new LoginFailedError();
      throw new AuthProviderError(error.code ?? "unknown", error.message);
    }
  }

  static async signOut(): Promise<void> {
    const db = await SupabaseServer.client();
    const { error } = await db.auth.signOut();
    SupabaseUtil.checkAuth(error);
  }
}
