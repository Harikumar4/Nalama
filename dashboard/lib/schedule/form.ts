import { AuthUtil } from "@/lib/auth/util";
import { PatientUtil } from "@/lib/patient/util";
import type { CallExpectation } from "@/lib/schedule/type";

export class ScheduleForm {
  static expectation(form: FormData): CallExpectation {
    return { scheduledAt: AuthUtil.text(form, "expectedAt", true, 60), changedAt: PatientUtil.optional(AuthUtil.text(form, "expectedChangedAt", false, 60)) };
  }

  static when(form: FormData): string {
    return AuthUtil.text(form, "when", true, 30);
  }
}
