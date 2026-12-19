import { ScheduleConstant } from "@/lib/schedule/constant";

export class ScheduleUtil {
  static instant(date: string, time: string): Date {
    const clock = time.length === 5 ? `${time}:00` : time.slice(0, 8);
    return new Date(`${date}T${clock}${ScheduleConstant.OFFSET}`);
  }

  static addDays(date: string, days: number): string {
    const base = new Date(`${date}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() + days);
    return base.toISOString().slice(0, 10);
  }

  static plan(dischargeDate: string, callDays: number[], callTime: string, now: Date): Date[] {
    return [...new Set(callDays)]
      .filter((day) => Number.isInteger(day) && day >= 0 && day <= ScheduleConstant.MAX_DAY)
      .sort((a, b) => a - b)
      .map((day) => ScheduleUtil.instant(ScheduleUtil.addDays(dischargeDate, day), callTime))
      .filter((instant) => instant.getTime() > now.getTime());
  }

  static local(instant: Date): { date: string; time: string } {
    const shifted = new Date(instant.getTime() + ScheduleConstant.OFFSET_MS);
    return { date: shifted.toISOString().slice(0, 10), time: shifted.toISOString().slice(11, 16) };
  }

  static parseWhen(text: string): Date | null {
    const match = ScheduleConstant.WHEN_PATTERN.exec(text.trim());
    if (!match) return null;
    const [year, month, day, hour, minute] = match.slice(1).map(Number);
    if (year < ScheduleConstant.MIN_YEAR || year > ScheduleConstant.MAX_YEAR || hour > 23 || minute > 59) return null;
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
    return ScheduleUtil.instant(text.trim().slice(0, 10), text.trim().slice(11, 16));
  }

  static insideHours(time: string, start: string, end: string): boolean {
    const clock = time.slice(0, 5);
    return clock >= start.slice(0, 5) && clock <= end.slice(0, 5);
  }
}
