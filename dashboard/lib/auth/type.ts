import type { AuthConstant } from "@/lib/auth/constant";

export type Role = (typeof AuthConstant.ROLES)[number];

export type InviteRole = (typeof AuthConstant.INVITE_ROLES)[number];

export type Language = (typeof AuthConstant.LANGUAGES)[number];

export type SessionStaff = {
  id: string;
  hospitalId: string;
  role: Role;
  fullName: string;
  username: string;
};

export type SignupInput = {
  adminName: string;
  username: string;
  password: string;
  recoveryEmail: string;
  hospitalName: string;
  city: string;
  phone: string;
  emergencyPhone: string;
  defaultLanguage: Language;
  callingStart: string;
  callingEnd: string;
};

export type FormState = { error?: string; field?: string; ok?: boolean; message?: string; values?: Record<string, string> };
