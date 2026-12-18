import { InvalidInputError } from "@/lib/auth/error";
import { AuthUtil } from "@/lib/auth/util";
import type { PatientDraft } from "@/lib/patient/type";
import { PatientUtil } from "@/lib/patient/util";

export class PatientForm {
  static read(form: FormData): { draft: PatientDraft; conditionIds: string[]; doctorId: string | null; nurseId: string | null; expectedUpdatedAt: string | null } {
    const fullName = PatientUtil.normalizeName(AuthUtil.text(form, "fullName", true, 120));
    const phones = PatientUtil.phones(AuthUtil.text(form, "phone", true, 60));
    if (phones.length !== 1) throw new InvalidInputError("phone", "Use one mobile number, digits only.");
    const phone = phones[0];
    const surgeryName = PatientUtil.normalizeName(AuthUtil.text(form, "surgeryName", true, 120));
    const dischargeDate = PatientForm.date(form, "dischargeDate", true);
    const surgeryDate = PatientForm.date(form, "surgeryDate", false);
    const languageText = AuthUtil.text(form, "language", false, 5);
    const language = languageText ? AuthUtil.language(languageText) : null;
    const ageText = AuthUtil.text(form, "age", false, 5);
    const age = ageText ? PatientUtil.parseAge(ageText) : null;
    if (ageText && age === null) throw new InvalidInputError("age", "Use a number of years.");
    const genderText = AuthUtil.text(form, "gender", false, 10);
    const gender = genderText ? PatientUtil.parseGender(genderText) : null;
    if (genderText && !gender) throw new InvalidInputError("gender", "Choose male, female or other.");
    const conditionIds = form.getAll("conditionIds").filter((value): value is string => typeof value === "string" && value.length > 0);
    const newConditions = PatientUtil.splitConditions(AuthUtil.text(form, "newConditions", false, 500));
    return {
      draft: {
        fullName,
        phone,
        surgeryName,
        dischargeDate: dischargeDate!,
        surgeryDate,
        doctorName: null,
        nurseName: null,
        language,
        age,
        gender,
        medicines: PatientUtil.optional(AuthUtil.text(form, "medicines", false, 1000)),
        hospitalPatientNo: PatientUtil.optional(AuthUtil.text(form, "hospitalPatientNo", false, 60)),
        conditionNames: newConditions,
        notes: PatientUtil.optional(AuthUtil.text(form, "notes", false, 1000)),
      },
      conditionIds,
      doctorId: PatientUtil.optional(AuthUtil.text(form, "doctorId", false, 60)),
      nurseId: PatientUtil.optional(AuthUtil.text(form, "nurseId", false, 60)),
      expectedUpdatedAt: PatientUtil.optional(AuthUtil.text(form, "expectedUpdatedAt", false, 60)),
    };
  }

  static date(form: FormData, name: string, required: boolean): string | null {
    const text = AuthUtil.text(form, name, required, 30);
    if (!text) return null;
    const date = PatientUtil.parseDate(text);
    if (!date) throw new InvalidInputError(name, "Use a date like 05/11/2026.");
    return date;
  }
}
