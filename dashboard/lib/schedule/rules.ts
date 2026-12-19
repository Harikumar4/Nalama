import { CallChangeError } from "@/lib/schedule/error";
import { ScheduleConstant } from "@/lib/schedule/constant";
import { ScheduleUtil } from "@/lib/schedule/util";

export class CallRules {
  static check(whenText: string, hours: { calling_start: string; calling_end: string }, now: Date): Date {
    const when = ScheduleUtil.parseWhen(whenText);
    if (!when) throw new CallChangeError("Choose a date and a time.", "when");
    if (when.getTime() <= now.getTime()) throw new CallChangeError(ScheduleConstant.MESSAGE.past, "when");
    if (!ScheduleUtil.insideHours(ScheduleUtil.local(when).time, hours.calling_start, hours.calling_end)) {
      throw new CallChangeError(ScheduleConstant.MESSAGE.hours, "when");
    }
    return when;
  }
}
