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

  static waited(since: string, now: Date): string {
    const minutes = Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / 60000));
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h`;
    return `${Math.floor(minutes / 1440)} d`;
  }

  static language(language: Language | null): string {
    return language ? AuthConstant.LANGUAGE_LABEL[language] : "Hospital default";
  }

  static clock(time: string): string {
    const [hour, minute] = time.split(":").map(Number);
    const suffix = hour >= 12 ? "PM" : "AM";
    return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, "0")} ${suffix}`;
  }

  static trail(call: { createdAt: string; changedAt: string | null; hasCreator: boolean; hasChanger: boolean; createdByName: string | null; changedByName: string | null }): string {
    if (call.hasChanger && call.changedAt) return `Moved by ${call.changedByName ?? "a former staff member"}, ${PatientFormat.callTime(call.changedAt)}`;
    if (call.hasCreator) return `Added by ${call.createdByName ?? "a former staff member"}, ${PatientFormat.callTime(call.createdAt)}`;
    return "Planned by Nalama";
  }
}
