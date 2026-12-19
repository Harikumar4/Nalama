import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { ImportChoiceError, PatientSaveError } from "@/lib/patient/error";
import { ImportService } from "@/lib/patient/importer";
import { PatientService } from "@/lib/patient/patient";
import type { Mapping, SheetRow } from "@/lib/patient/type";
import { PatientWriter } from "@/lib/patient/writer";
import { ScheduleUtil } from "@/lib/schedule/util";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Row } from "@/lib/supabase/type";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const hospitalFixture = new TestHospital(`${tag}i`);
const mapping: Mapping = { fullName: 0, phone: 1, surgeryName: 2, dischargeDate: 3, doctorName: 4, language: 5, age: 6, conditions: 7, notes: 8 };
let hospital: Row<"hospitals">;
let doctor: TestPerson;
let nurse: TestPerson;

const sheet = (lines: string[][], start = 5): SheetRow[] => lines.map((cells, i) => ({ row: start + i, cells }));
const future = (days: number): string => {
  const date = new Date(Date.now() + days * 86400000);
  return `${String(date.getUTCDate()).padStart(2, "0")}/${String(date.getUTCMonth() + 1).padStart(2, "0")}/${date.getUTCFullYear()}`;
};
const count = async (table: "patients" | "calls" | "care_topics" | "patient_conditions") => {
  const { count: total } = await SupabaseAdmin.client().from(table).select("hospital_id", { count: "exact", head: true }).eq("hospital_id", hospitalFixture.hospitalId);
  return total ?? 0;
};

beforeAll(async () => {
  await hospitalFixture.create();
  doctor = await hospitalFixture.join("doctor", "doc");
  nurse = await hospitalFixture.join("nurse", "nur");
  hospital = await HospitalService.get(hospitalFixture.admin.db);
});

afterAll(async () => {
  await hospitalFixture.destroy();
});

describe("a messy import", () => {
  const choices = [
    { name: "TKR", kind: "surgery" as const, topicId: "new" },
    { name: "Diabetes", kind: "condition" as const, topicId: "new" },
    { name: "HTN", kind: "condition" as const, topicId: "new" },
  ];
  const lines = [
    ["  Asha   Test ", "+91 98765-43210 / 9876500000", "TKR", future(1), `Dr. doc ${tag}`, "Tamil", "64 yrs", "Diabetes, HTN", "Likes morning calls"],
    ["Mrs. Lakshmi", "9876543211", "TKR", future(1), "", "", "", "", ""],
    ["Lakshmi", "9876543211", "TKR", future(2), "", "", "", "", ""],
    ["50%_Test", "9876543212", "TKR", future(1), "", "klingon", "", "", ""],
    ["asha test", "98765 43210", "TKR", future(1), "", "", "", "", ""],
    ["No Phone", "", "TKR", future(1), "", "", "", "", ""],
  ];

  it("saves the right values, and flags bad rows and duplicates with their real row numbers", async () => {
    const preview = await ImportService.preview(hospitalFixture.admin.db, sheet(lines), mapping);
    expect(preview.rows.map((row) => [row.row, row.status])).toEqual([[5, "ready"], [6, "ready"], [7, "ready"], [8, "ready"], [9, "bad"], [10, "bad"]]);
    expect(preview.rows[0].warnings.join(" ")).toMatch(/Two phone numbers/);
    expect(preview.rows[3].warnings.join(" ")).toMatch(/Language/);
    expect(preview.rows[4].reason).toMatch(/Duplicate of row 5/);
    expect(preview.unknownTopics.map((topic) => topic.name).sort()).toEqual(["Diabetes", "HTN", "TKR"]);
    expect(await count("patients")).toBe(0);

    await expect(ImportService.commit(hospitalFixture.admin.db, hospital, sheet(lines), mapping, [])).rejects.toBeInstanceOf(ImportChoiceError);
    expect(await count("care_topics")).toBe(1);

    const result = await ImportService.commit(hospitalFixture.admin.db, hospital, sheet(lines), mapping, choices);
    expect(result).toEqual({ added: 4, updated: 0, skipped: 2 });
    const admin = SupabaseAdmin.client();
    const { data } = await admin.from("patients").select("full_name, phone, language, age, doctor_id, surgery:care_topics!patients_surgery_same_hospital_fk(name)").eq("hospital_id", hospitalFixture.hospitalId).order("full_name");
    expect(data?.map((row) => row.full_name)).toEqual(["50%_Test", "Asha Test", "Lakshmi", "Mrs. Lakshmi"]);
    const asha = data?.find((row) => row.full_name === "Asha Test");
    expect(asha).toMatchObject({ phone: "9876543210", language: "ta", age: 64, doctor_id: doctor.id, surgery: { name: "TKR" } });
    expect((await count("patient_conditions"))).toBe(2);
    const notes = await admin.from("instructions").select("text, scope").eq("hospital_id", hospitalFixture.hospitalId);
    expect(notes.data).toEqual([{ text: "Likes morning calls", scope: "every_call" }]);
    expect(await count("calls")).toBeGreaterThanOrEqual(4);
  });

  it("importing again makes no copies, and an empty cell never wipes a saved value", async () => {
    const calls = await count("calls");
    const again = [
      ["Asha Test", "9876543210", "TKR", future(1), "", "", "", "", "Likes morning calls"],
      ["Mrs. Lakshmi", "9876543211", "TKR", future(1), "", "", "", "", ""],
    ];
    const result = await ImportService.commit(hospitalFixture.admin.db, hospital, sheet(again), mapping, []);
    expect(result).toMatchObject({ added: 0, updated: 2 });
    expect(await count("patients")).toBe(4);
    expect(await count("calls")).toBe(calls);
    const asha = await SupabaseAdmin.client().from("patients").select("language, age, doctor_id").eq("hospital_id", hospitalFixture.hospitalId).eq("phone", "9876543210").single();
    expect(asha.data).toMatchObject({ language: "ta", age: 64, doctor_id: doctor.id });
    const notes = await SupabaseAdmin.client().from("instructions").select("id").eq("hospital_id", hospitalFixture.hospitalId);
    expect(notes.data?.length).toBe(1);
  });

  it("a corrected discharge date replaces only calls that no person created, moved or cancelled", async () => {
    const admin = SupabaseAdmin.client();
    const patient = await admin.from("patients").select("id").eq("hospital_id", hospitalFixture.hospitalId).eq("phone", "9876543211").eq("full_name", "Mrs. Lakshmi").single();
    const id = patient.data!.id;
    const made = await hospitalFixture.admin.db.from("calls").insert({ hospital_id: hospitalFixture.hospitalId, patient_id: id, trigger: "schedule", scheduled_at: ScheduleUtil.instant(ScheduleUtil.local(new Date(Date.now() + 5 * 86400000)).date, "11:00").toISOString() });
    expect(made.error).toBeNull();
    await ImportService.commit(hospitalFixture.admin.db, hospital, sheet([["Mrs. Lakshmi", "9876543211", "TKR", future(3), "", "", "", "", ""]]), mapping, []);
    const calls = await admin.from("calls").select("status, created_by").eq("patient_id", id);
    const byPerson = calls.data?.filter((call) => call.created_by !== null) ?? [];
    expect(byPerson.length).toBe(1);
    expect(byPerson[0].status).toBe("scheduled");
    expect(calls.data?.some((call) => call.created_by === null && call.status === "cancelled")).toBe(true);
  });
});

describe("safety of the save", () => {
  it("a failure halfway saves nothing, not even the topics", async () => {
    const before = { patients: await count("patients"), topics: await count("care_topics"), calls: await count("calls") };
    const good = ImportService.draft(["Half Way", "9000000001", "Brand New Surgery", future(1)], mapping);
    const bad = ImportService.draft(["Half Way Two", "9000000002", "Brand New Surgery", future(1)], mapping);
    if (!("draft" in good) || !("draft" in bad)) throw new Error("drafts");
    await expect(
      PatientWriter.importMany(
        hospitalFixture.admin.db,
        hospital,
        [
          { row: 1, draft: good.draft, doctorId: null, nurseId: null },
          { row: 2, draft: bad.draft, doctorId: nurse.id, nurseId: null },
        ],
        [{ name: "Brand New Surgery", kind: "surgery", topicId: "new" }],
        new Date(),
      ),
    ).rejects.toMatchObject({ code: "23503" });
    expect({ patients: await count("patients"), topics: await count("care_topics"), calls: await count("calls") }).toEqual(before);
  });

  it("a nurse cannot import, by the server or by calling the database directly", async () => {
    await expect(ImportService.commit(nurse.db, hospital, sheet([["Nurse Try", "9000000003", "TKR", future(1)]]), mapping, [])).rejects.toBeInstanceOf(PatientSaveError);
    const direct = await nurse.db.rpc("import_patients", { p_rows: [], p_choices: [] });
    expect(direct.error?.code).toBe("42501");
    const form = await nurse.db.rpc("save_patient", { p_patient_id: null, p_expected_updated_at: null, p_full_name: "Nurse Add", p_phone: "9000000004", p_surgery_name: "TKR", p_discharge_date: "2030-01-01", p_surgery_date: null, p_language: null, p_doctor_id: null, p_nurse_id: null, p_age: null, p_gender: null, p_medicines: null, p_hospital_patient_no: null, p_condition_ids: [], p_condition_names: [], p_notes: null, p_plan: [] });
    expect(form.error?.code).toBe("42501");
  });

  it("a wrong phone number is refused when the database is called directly", async () => {
    const before = await count("patients");
    const call = (phone: string) =>
      hospitalFixture.admin.db.rpc("save_patient", { p_patient_id: null, p_expected_updated_at: null, p_full_name: "Direct Add", p_phone: phone, p_surgery_name: "TKR", p_discharge_date: "2030-01-01", p_surgery_date: null, p_language: null, p_doctor_id: null, p_nurse_id: null, p_age: null, p_gender: null, p_medicines: null, p_hospital_patient_no: null, p_condition_ids: [], p_condition_names: [], p_notes: null, p_plan: [] });
    for (const phone of ["987654321", "98765432101", "5876543210", "+919876543210", "9.00001E+09", "98765abc10", ""]) {
      const result = await call(phone);
      expect(result.error?.message, phone).toBe("nalama:bad_phone");
    }
    const good = await call("9000000099");
    expect(good.error).toBeNull();
    expect(await count("patients")).toBe(before + 1);
    const row = { row_no: 1, full_name: "Direct Import", surgery_name: "TKR", discharge_date: "2030-01-01", condition_names: [], plan: [] };
    const bulk = await hospitalFixture.admin.db.rpc("import_patients", { p_rows: [{ ...row, phone: "9000000098" }, { ...row, row_no: 2, full_name: "Direct Import Two", phone: "12345" }], p_choices: [] });
    expect(bulk.error?.message).toBe("nalama:bad_phone");
    expect(await count("patients")).toBe(before + 1);
  });

  it("the table itself refuses a wrong number on a new row or a changed number, and lets other changes through", async () => {
    const admin = SupabaseAdmin.client();
    const topic = await admin.from("care_topics").select("id").eq("hospital_id", hospitalFixture.hospitalId).eq("kind", "surgery").limit(1).single();
    const fresh = { hospital_id: hospitalFixture.hospitalId, full_name: "Table Number", surgery_id: topic.data!.id, discharge_date: "2026-12-01" };
    const refused = await admin.from("patients").insert({ ...fresh, phone: "12345" });
    expect(refused.error?.message).toBe("nalama:bad_phone");
    const saved = await admin.from("patients").insert({ ...fresh, phone: "9000000097" }).select("id").single();
    expect(saved.error).toBeNull();
    const changed = await admin.from("patients").update({ phone: "12345" }).eq("id", saved.data!.id);
    expect(changed.error?.message).toBe("nalama:bad_phone");
    const renamed = await admin.from("patients").update({ age: 40 }).eq("id", saved.data!.id);
    expect(renamed.error).toBeNull();
  });

  it("an edit from an old copy is refused and nothing is overwritten", async () => {
    const admin = SupabaseAdmin.client();
    const row = await admin.from("patients").select("id, updated_at, surgery_id").eq("hospital_id", hospitalFixture.hospitalId).eq("phone", "9876543210").single();
    const base = ImportService.draft(["Asha Test", "9876543210", "TKR", future(1), "", "", "50"], mapping);
    if (!("draft" in base)) throw new Error("draft");
    const input = { patientId: row.data!.id, expectedUpdatedAt: row.data!.updated_at, draft: base.draft, conditionIds: [], doctorId: doctor.id, nurseId: nurse.id };
    await PatientService.save(hospitalFixture.admin.db, hospital, input);
    const stale = { ...input, draft: { ...base.draft, age: 99 } };
    await expect(PatientService.save(hospitalFixture.admin.db, hospital, stale)).rejects.toThrow(/Someone else changed/);
    const check = await admin.from("patients").select("age").eq("id", row.data!.id).single();
    expect(check.data?.age).toBe(50);
  });
});

describe("a big import", () => {
  it("saves 1,000 rows well inside 30 seconds, and later previews read past 1,000 patients", async () => {
    const lines = Array.from({ length: 1000 }, (_, i) => [`Bulk Patient ${i}`, `8${String(100000000 + i)}`, "TKR", future(1 + (i % 5)), "", "en", "", "", ""]);
    const started = Date.now();
    const result = await ImportService.commit(hospitalFixture.admin.db, hospital, sheet(lines), mapping, []);
    expect(Date.now() - started).toBeLessThan(30000);
    expect(result.added).toBe(1000);
    const preview = await ImportService.preview(hospitalFixture.admin.db, sheet(lines.slice(0, 3)), mapping);
    expect(preview.rows.every((row) => row.status === "update")).toBe(true);
    const page = await PatientService.list(hospitalFixture.admin.db, "bulk patient 99", 1);
    expect(page.total).toBe(11);
    const odd = await PatientService.list(hospitalFixture.admin.db, "50%_", 1);
    expect(odd.items.map((item) => item.fullName)).toEqual(["50%_Test"]);
    const none = await PatientService.list(hospitalFixture.admin.db, "%", 1);
    expect(none.total).toBe(1);
  });
});
