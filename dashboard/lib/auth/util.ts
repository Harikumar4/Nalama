import { AuthConstant } from "@/lib/auth/constant";
import { InvalidInputError } from "@/lib/auth/error";
import type { InviteRole, Language, Role } from "@/lib/auth/type";

export class AuthUtil {
  static emailFor(username: string): string {
    return `${username.trim().toLowerCase()}@${AuthConstant.EMAIL_DOMAIN}`;
  }

  static text(form: FormData, name: string, required = true, max = 200): string {
    const raw = form.get(name);
    const value = typeof raw === "string" ? raw.trim() : "";
    if (required && !value) throw new InvalidInputError(name, "This is needed.");
    if (value.length > max) throw new InvalidInputError(name, `Keep this under ${max} characters.`);
    return value;
  }

  static username(value: string): string {
    const trimmed = value.trim();
    if (!AuthConstant.USERNAME_PATTERN.test(trimmed)) {
      throw new InvalidInputError("username", "3 to 32 letters, digits, dots or underscores.");
    }
    return trimmed;
  }

  static password(value: string): string {
    if (value.length < AuthConstant.PASSWORD_MIN) {
      throw new InvalidInputError("password", `At least ${AuthConstant.PASSWORD_MIN} characters.`);
    }
    if (value.length > AuthConstant.PASSWORD_MAX) {
      throw new InvalidInputError("password", `At most ${AuthConstant.PASSWORD_MAX} characters.`);
    }
    return value;
  }

  static email(value: string): string {
    const trimmed = value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      throw new InvalidInputError("recoveryEmail", "That doesn't look like an email address.");
    }
    return trimmed;
  }

  static language(value: string): Language {
    const match = AuthConstant.LANGUAGES.find((code) => code === value);
    if (!match) throw new InvalidInputError("defaultLanguage", "Pick Tamil or English.");
    return match;
  }

  static time(field: string, value: string): string {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
    if (!match) throw new InvalidInputError(field, "Use a time like 09:00.");
    return `${match[1]}:${match[2]}`;
  }

  static phone(field: string, value: string): string {
    const cleaned = value.replace(/[\s\-()]/g, "");
    if (!/^\+?\d{6,15}$/.test(cleaned)) throw new InvalidInputError(field, "Use digits only, 6 to 15 of them.");
    return cleaned;
  }

  static isRole(value: string): value is Role {
    return AuthConstant.ROLES.some((role) => role === value);
  }

  static inviteRole(value: string): InviteRole {
    const match = AuthConstant.INVITE_ROLES.find((role) => role === value);
    if (!match) throw new InvalidInputError("role", "Pick doctor or nurse.");
    return match;
  }

  static isProtected(pathname: string): boolean {
    return AuthConstant.PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  }

  static isAdminOnly(pathname: string): boolean {
    return AuthConstant.ADMIN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  }
}
