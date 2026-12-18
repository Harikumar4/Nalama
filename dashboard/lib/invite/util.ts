import { InviteConstant } from "@/lib/invite/constant";

export class InviteUtil {
  static token(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(InviteConstant.TOKEN_BYTES));
    return InviteUtil.hex(bytes);
  }

  static async hash(token: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    return InviteUtil.hex(new Uint8Array(digest));
  }

  static hex(bytes: Uint8Array): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  static expiry(): string {
    return new Date(Date.now() + InviteConstant.TTL_HOURS * 60 * 60 * 1000).toISOString();
  }

  static looksValid(token: string): boolean {
    return new RegExp(`^[0-9a-f]{${InviteConstant.TOKEN_BYTES * 2}}$`).test(token);
  }
}
