import { AuthConstant } from "@/lib/auth/constant";
import { InvalidInputError } from "@/lib/auth/error";
import { AuthUtil } from "@/lib/auth/util";
import { HospitalConstant } from "@/lib/hospital/constant";
import type { SettingsInput } from "@/lib/hospital/type";
import { ScheduleUtil } from "@/lib/schedule/util";

export class SettingsForm {
  static parse(form: FormData): SettingsInput {
    const callingStart = AuthUtil.time("callingStart", AuthUtil.text(form, "callingStart"));
    const callingEnd = AuthUtil.time("callingEnd", AuthUtil.text(form, "callingEnd"));
    if (callingStart >= callingEnd) throw new InvalidInputError("callingEnd", "The calling hours must end after they start.");
    const callTime = AuthUtil.time("callTime", AuthUtil.text(form, "callTime"));
    if (!ScheduleUtil.insideHours(callTime, callingStart, callingEnd)) {
      throw new InvalidInputError("callTime", "Choose a time inside the calling hours.");
    }
    const emergency = AuthUtil.text(form, "emergencyPhone", false);
    return {
      name: AuthUtil.text(form, "hospitalName", true, HospitalConstant.NAME_MAX),
      city: AuthUtil.text(form, "city", true, HospitalConstant.CITY_MAX),
      phone: AuthUtil.phone("phone", AuthUtil.text(form, "phone")),
      emergencyPhone: emergency ? AuthUtil.phone("emergencyPhone", emergency) : AuthConstant.DEFAULT_EMERGENCY,
      defaultLanguage: AuthUtil.language(AuthUtil.text(form, "defaultLanguage")),
      callingStart,
      callingEnd,
      callDays: SettingsForm.days(AuthUtil.text(form, "callDays", false)),
      callTime,
    };
  }

  static days(text: string): number[] {
    const parts = text.split(/[\s,]+/).filter(Boolean);
    if (parts.length === 0) throw new InvalidInputError("callDays", "Add at least one call day, like 2, 7, 14.");
    if (parts.length > HospitalConstant.MAX_CALL_DAYS) {
      throw new InvalidInputError("callDays", `Use at most ${HospitalConstant.MAX_CALL_DAYS} call days.`);
    }
    const days = parts.map((part) => {
      const day = /^\d+$/.test(part) ? Number(part) : NaN;
      if (!Number.isInteger(day) || day < HospitalConstant.MIN_DAY || day > HospitalConstant.MAX_DAY) {
        throw new InvalidInputError("callDays", `Call days are whole numbers from ${HospitalConstant.MIN_DAY} to ${HospitalConstant.MAX_DAY}, like 2, 7, 14.`);
      }
      return day;
    });
    if (new Set(days).size !== days.length) throw new InvalidInputError("callDays", "Each call day can be used only once.");
    return days.sort((a, b) => a - b);
  }
}
