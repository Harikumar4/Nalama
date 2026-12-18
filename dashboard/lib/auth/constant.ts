export class AuthConstant {
  static readonly EMAIL_DOMAIN = "login.nalama.invalid";
  static readonly USERNAME_PATTERN = /^[a-z0-9][a-z0-9._]{2,31}$/i;
  static readonly PASSWORD_MIN = 8;
  static readonly PASSWORD_MAX = 72;
  static readonly NAME_MAX = 80;
  static readonly LANGUAGES = ["ta", "en"] as const;
  static readonly LANGUAGE_LABEL: Record<"ta" | "en", string> = { ta: "Tamil", en: "English" };
  static readonly ROLES = ["admin", "doctor", "nurse"] as const;
  static readonly INVITE_ROLES = ["doctor", "nurse"] as const;
  static readonly HOME_PATH = "/patients";
  static readonly LOGIN_PATH = "/login";
  static readonly ONBOARD_PATH = "/onboard";
  static readonly PROTECTED_PREFIXES = ["/patients", "/staff", "/documents", "/settings"];
  static readonly ADMIN_PREFIXES = ["/staff", "/documents", "/settings", "/patients/import", "/patients/new"];
  static readonly LOGIN_FAILED_MESSAGE = "Wrong username or password.";
  static readonly DEFAULT_CALLING_START = "09:00";
  static readonly DEFAULT_CALLING_END = "19:00";
  static readonly DEFAULT_EMERGENCY = "108";
}
