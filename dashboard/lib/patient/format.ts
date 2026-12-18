import { AuthConstant } from "@/lib/auth/constant";
import type { Language } from "@/lib/auth/type";

export class PatientFormat {
  static date(date: string): string {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }

  static callTime(instant: string): string {
    return new Date(instant).toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });
  }

  static language(language: Language | null): string {
    return language ? AuthConstant.LANGUAGE_LABEL[language] : "Hospital default";
  }
}
