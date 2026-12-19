import { PatientConstant } from "@/lib/patient/constant";
import { PatientNotFoundError } from "@/lib/patient/error";
import type { PatientDetail, PatientPage, PatientRecord, StaffOption } from "@/lib/patient/type";
import { PatientUtil } from "@/lib/patient/util";
import { PatientWriter, type SaveInput } from "@/lib/patient/writer";
import type { Db, Row } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class PatientService {
  static async list(db: Db, search: string, page: number, now = new Date()): Promise<PatientPage> {
    const size = PatientConstant.PAGE_ROWS;
    const wanted = Math.max(1, Math.floor(page) || 1);
    let query = db
      .from("patients")
      .select(
        "id, full_name, phone, discharge_date, language, doctor_id, nurse_id, surgery:care_topics!patients_surgery_same_hospital_fk(name), doctor:staff!patients_doctor_same_hospital_fk(full_name), nurse:staff!patients_nurse_same_hospital_fk(full_name)",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .order("id")
      .range((wanted - 1) * size, wanted * size - 1);
    const filter = PatientUtil.searchFilter(search.trim().slice(0, PatientConstant.SEARCH_MAX));
    if (filter) query = query.or(filter);
    const { data, error, count } = await query;
    SupabaseUtil.check(error);
    const rows = data ?? [];
    const next = await PatientService.nextCalls(
      db,
      rows.map((row) => row.id),
      now,
    );
    const total = count ?? rows.length;
    return {
      total,
      page: wanted,
      pages: Math.max(1, Math.ceil(total / size)),
      items: rows.map((row) => ({
        id: row.id,
        fullName: row.full_name,
        phone: row.phone,
        surgeryName: row.surgery?.name ?? "",
        dischargeDate: row.discharge_date,
        doctorName: row.doctor?.full_name ?? null,
        nurseName: row.nurse?.full_name ?? null,
        doctorId: row.doctor_id,
        nurseId: row.nurse_id,
        language: PatientUtil.isLanguage(row.language) ? row.language : null,
        nextCall: next.get(row.id) ?? null,
      })),
    };
  }

  static async nextCalls(db: Db, ids: string[], now: Date): Promise<Map<string, string>> {
    const next = new Map<string, string>();
    if (ids.length === 0) return next;
    const { data, error } = await db
      .from("calls")
      .select("patient_id, scheduled_at")
      .in("patient_id", ids)
      .eq("status", "scheduled")
      .gte("scheduled_at", now.toISOString())
      .order("scheduled_at");
    SupabaseUtil.check(error);
    for (const call of data ?? []) if (!next.has(call.patient_id)) next.set(call.patient_id, call.scheduled_at);
    return next;
  }

  static async get(db: Db, id: string): Promise<PatientRecord> {
    const { data, error } = await db.from("patients").select(PatientConstant.COLUMNS).eq("id", id).maybeSingle();
    SupabaseUtil.check(error);
    if (!data) throw new PatientNotFoundError();
    return data;
  }

  static async detail(db: Db, id: string): Promise<PatientDetail> {
    const patient = await PatientService.get(db, id);
    const [surgery, conditions, people] = await Promise.all([
      db.from("care_topics").select("name").eq("id", patient.surgery_id).maybeSingle(),
      db.from("patient_conditions").select("topic:care_topics!patient_conditions_topic_same_hospital_fk(name)").eq("patient_id", id),
      db.from("staff").select("id, full_name").in("id", [patient.doctor_id, patient.nurse_id].filter((value): value is string => value !== null)),
    ]);
    SupabaseUtil.check(surgery.error);
    SupabaseUtil.check(conditions.error);
    SupabaseUtil.check(people.error);
    const nameOf = (staffId: string | null): string | null => (people.data ?? []).find((member) => member.id === staffId)?.full_name ?? null;
    return {
      patient,
      surgeryName: surgery.data?.name ?? "",
      conditionNames: (conditions.data ?? []).map((row) => row.topic?.name ?? "").filter((name) => name).sort((a, b) => a.localeCompare(b)),
      doctorName: nameOf(patient.doctor_id),
      nurseName: nameOf(patient.nurse_id),
    };
  }

  static async conditionIds(db: Db, id: string): Promise<string[]> {
    const { data, error } = await db.from("patient_conditions").select("topic_id").eq("patient_id", id);
    SupabaseUtil.check(error);
    return (data ?? []).map((row) => row.topic_id);
  }

  static async staffOptions(db: Db): Promise<StaffOption[]> {
    const { data, error } = await db.from("staff").select("id, full_name, role").eq("is_active", true).in("role", ["doctor", "nurse"]).order("full_name");
    SupabaseUtil.check(error);
    return (data ?? []).map((row) => ({ id: row.id, fullName: row.full_name, role: row.role }));
  }

  static async save(db: Db, hospital: Row<"hospitals">, input: SaveInput): Promise<{ id: string; outcome: "added" | "updated" }> {
    return PatientWriter.saveOne(db, hospital, input);
  }
}
