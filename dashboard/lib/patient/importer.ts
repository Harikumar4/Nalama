import { PatientConstant } from "@/lib/patient/constant";
import { ImportChoiceError } from "@/lib/patient/error";
import { PatientWriter } from "@/lib/patient/writer";
import type { ImportPreview, ImportResult, Mapping, PatientDraft, PreviewRow, SheetRow, TopicChoice } from "@/lib/patient/type";
import { PatientUtil } from "@/lib/patient/util";
import { TopicService } from "@/lib/topic/topic";
import type { Db, Row } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class ImportService {
  static async preview(db: Db, rows: SheetRow[], mapping: Mapping, now = new Date()): Promise<ImportPreview> {
    const [topics, aliases, staff, existing] = await Promise.all([
      TopicService.list(db),
      TopicService.aliases(db),
      ImportService.staff(db),
      ImportService.existingKeys(db),
    ]);
    const resolve = TopicService.resolver(topics, aliases);
    const unknown = new Map<string, { name: string; kind: "surgery" | "condition" }>();
    const seen = new Map<string, number>();
    const result: PreviewRow[] = rows.map((line) => {
      const bad = (reason: string): PreviewRow => ({ row: line.row, status: "bad", reason, warnings: [], draft: null, doctorId: null, nurseId: null });
      const built = ImportService.draft(line.cells, mapping, now);
      if ("reason" in built) return bad(built.reason);
      const { draft, warnings } = built;
      const key = PatientUtil.identityKey(draft.phone, draft.fullName);
      const earlier = seen.get(key);
      if (earlier !== undefined) return bad(`Duplicate of row ${earlier} in this file. Not imported.`);
      seen.set(key, line.row);
      if (!resolve(draft.surgeryName, "surgery")) {
        unknown.set(`surgery|${draft.surgeryName.toLowerCase()}`, { name: draft.surgeryName, kind: "surgery" });
      }
      for (const name of draft.conditionNames) {
        if (!resolve(name, "condition")) unknown.set(`condition|${name.toLowerCase()}`, { name, kind: "condition" });
      }
      const doctor = draft.doctorName ? PatientUtil.matchStaff(draft.doctorName, staff.filter((member) => member.role === "doctor")) : null;
      const nurse = draft.nurseName ? PatientUtil.matchStaff(draft.nurseName, staff.filter((member) => member.role === "nurse")) : null;
      if (draft.doctorName && !doctor) warnings.push(`Doctor "${draft.doctorName}" isn't on your staff list. Left empty.`);
      if (draft.nurseName && !nurse) warnings.push(`Nurse "${draft.nurseName}" isn't on your staff list. Left empty.`);
      return {
        row: line.row,
        status: existing.has(key) ? "update" : "ready",
        reason: null,
        warnings,
        draft,
        doctorId: doctor?.id ?? null,
        nurseId: nurse?.id ?? null,
      };
    });
    return { rows: result, unknownTopics: [...unknown.values()], topics };
  }

  static async commit(
    db: Db,
    hospital: Row<"hospitals">,
    rows: SheetRow[],
    mapping: Mapping,
    choices: TopicChoice[],
    now = new Date(),
  ): Promise<ImportResult> {
    const preview = await ImportService.preview(db, rows, mapping, now);
    const chosen: TopicChoice[] = [];
    const missing: string[] = [];
    for (const topic of preview.unknownTopics) {
      const choice = choices.find((c) => c.kind === topic.kind && c.name.toLowerCase() === topic.name.toLowerCase());
      const valid = choice && (choice.topicId === "new" || preview.topics.some((t) => t.id === choice.topicId && t.kind === topic.kind));
      if (valid) chosen.push({ name: topic.name, kind: topic.kind, topicId: choice.topicId });
      else missing.push(topic.name);
    }
    if (missing.length) throw new ImportChoiceError(missing);
    const ready = preview.rows.filter((row) => row.status !== "bad" && row.draft);
    const outcome = await PatientWriter.importMany(
      db,
      hospital,
      ready.map((row) => ({ row: row.row, draft: row.draft!, doctorId: row.doctorId, nurseId: row.nurseId })),
      chosen,
      now,
    );
    return { added: outcome.added, updated: outcome.updated, skipped: preview.rows.length - ready.length };
  }

  static draft(row: string[], mapping: Mapping, now = new Date()): { draft: PatientDraft; warnings: string[] } | { reason: string } {
    const warnings: string[] = [];
    const fullName = PatientUtil.normalizeName(PatientUtil.cell(row, mapping, "fullName"));
    if (!fullName) return { reason: "No patient name." };
    if (!PatientUtil.hasLetter(fullName)) return { reason: `"${fullName}" isn't a name. It needs letters.` };
    const phoneText = PatientUtil.cell(row, mapping, "phone");
    if (!phoneText) return { reason: "No phone number." };
    const phones = PatientUtil.phones(phoneText);
    if (phones.length === 0) return { reason: PatientUtil.phoneReason(phoneText) };
    if (phones.length > 1) warnings.push(`Two phone numbers in one cell. Used the first, ${phones[0]}.`);
    for (const ignored of PatientUtil.ignoredPhones(phoneText)) {
      warnings.push(`"${ignored}" in the phone cell isn't a valid mobile number. Ignored it and used ${phones[0]}.`);
    }
    const surgeryName = PatientUtil.normalizeName(PatientUtil.cell(row, mapping, "surgeryName"));
    if (!surgeryName) return { reason: "No surgery." };
    const dischargeText = PatientUtil.cell(row, mapping, "dischargeDate");
    if (!dischargeText) return { reason: "No discharge date." };
    const dischargeDate = PatientUtil.parseDate(dischargeText);
    if (!dischargeDate) return { reason: `"${dischargeText}" isn't a date. Use day/month/year.` };
    if (PatientUtil.daysAhead(dischargeDate, now) > PatientConstant.MAX_DISCHARGE_AHEAD_DAYS) {
      return { reason: `Discharge date "${dischargeText}" is more than ${PatientConstant.MAX_DISCHARGE_AHEAD_DAYS} days away. Check the year.` };
    }
    const surgeryText = PatientUtil.cell(row, mapping, "surgeryDate");
    const surgeryDate = surgeryText ? PatientUtil.parseDate(surgeryText) : null;
    if (surgeryText && !surgeryDate) warnings.push(`Surgery date "${surgeryText}" isn't a date. Left empty.`);
    const languageText = PatientUtil.cell(row, mapping, "language");
    const language = PatientUtil.parseLanguage(languageText);
    if (languageText && !language) warnings.push(`Language "${languageText}" isn't Tamil or English. Left empty.`);
    const ageText = PatientUtil.cell(row, mapping, "age");
    const age = ageText ? PatientUtil.parseAge(ageText) : null;
    if (ageText && age === null) warnings.push(`Age "${ageText}" isn't a number of years. Left empty.`);
    const genderText = PatientUtil.cell(row, mapping, "gender");
    const gender = genderText ? PatientUtil.parseGender(genderText) : null;
    if (genderText && !gender) warnings.push(`Gender "${genderText}" isn't clear. Left empty.`);
    return {
      draft: {
        fullName,
        phone: phones[0],
        surgeryName,
        dischargeDate,
        surgeryDate,
        doctorName: PatientUtil.optional(PatientUtil.cell(row, mapping, "doctorName")),
        nurseName: PatientUtil.optional(PatientUtil.cell(row, mapping, "nurseName")),
        language,
        age,
        gender,
        medicines: PatientUtil.optional(PatientUtil.cell(row, mapping, "medicines")),
        hospitalPatientNo: PatientUtil.optional(PatientUtil.cell(row, mapping, "hospitalPatientNo")),
        conditionNames: PatientUtil.splitConditions(PatientUtil.cell(row, mapping, "conditions")),
        notes: PatientUtil.optional(PatientUtil.cell(row, mapping, "notes")),
      },
      warnings,
    };
  }

  static missing(mapping: Mapping): string[] {
    return PatientConstant.FIELDS.filter((field) => field.required && (mapping[field.key] === null || mapping[field.key] === undefined)).map(
      (field) => field.label,
    );
  }

  static async staff(db: Db): Promise<{ id: string; fullName: string; role: string }[]> {
    const { data, error } = await db.from("staff").select("id, full_name, role").eq("is_active", true);
    SupabaseUtil.check(error);
    return (data ?? []).map((row) => ({ id: row.id, fullName: row.full_name, role: row.role }));
  }

  static async existingKeys(db: Db): Promise<Set<string>> {
    const rows = await SupabaseUtil.readAll((from, to) => db.from("patients").select("phone, full_name").order("id").range(from, to));
    return new Set(rows.map((row) => PatientUtil.identityKey(row.phone, row.full_name)));
  }
}
