import type { Language } from "@/lib/auth/type";

export type SettingsInput = {
  name: string;
  city: string;
  phone: string;
  emergencyPhone: string;
  defaultLanguage: Language;
  callingStart: string;
  callingEnd: string;
  callDays: number[];
  callTime: string;
};
