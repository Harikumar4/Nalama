import { PlanConstant } from "@/lib/plan/constant";

export class PlanUtil {
  static clean(text: string): string {
    const clean = text.replace(/\s+/g, " ").trim();
    return clean.length > PlanConstant.MAX_QUESTION ? clean.slice(0, PlanConstant.MAX_QUESTION).trim() : clean;
  }

  static day(dischargeDate: string, nextCallAt: string | null, now: Date): number {
    const next = nextCallAt ? new Date(nextCallAt) : now;
    const local = new Intl.DateTimeFormat("en-CA", { timeZone: PlanConstant.TIME_ZONE }).format(next > now ? next : now);
    return Math.round((Date.parse(`${local}T00:00:00Z`) - Date.parse(`${dischargeDate}T00:00:00Z`)) / 86400000);
  }

  static numbered(prefix: string, items: string[]): string[] {
    return items.length > 0 ? items.map((item, index) => `${prefix}${index + 1}: ${item}`) : ["none"];
  }
}
