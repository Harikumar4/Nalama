import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InvalidInputError, NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { InstructionChangeError } from "@/lib/instruction/error";
import { InstructionService } from "@/lib/instruction/instruction";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const fixture = new TestHospital(`${tag}n`);
let nurse: TestPerson;
let stranger: TestPerson;
let patientId = "";

const staffOf = (person: TestPerson, role: SessionStaff["role"]): SessionStaff => ({ id: person.id, hospitalId: fixture.hospitalId, role, fullName: person.username, username: person.username });
const stored = async () => {
  const { data } = await SupabaseAdmin.client().from("instructions").select("id, text, written_by, scope, removed_at, used_in_call_id").eq("patient_id", patientId).order("created_at");
  return data ?? [];
};

beforeAll(async () => {
  await fixture.create();
  nurse = await fixture.join("nurse", "nur");
  stranger = await fixture.join("nurse", "str");
  const topic = await fixture.admin.db.from("care_topics").insert({ hospital_id: fixture.hospitalId, kind: "surgery", name: "Knee replacement" }).select("id").single();
  const made = await fixture.admin.db
    .from("patients")
    .insert({ hospital_id: fixture.hospitalId, full_name: "Note Patient", phone: "9000000021", surgery_id: topic.data!.id, discharge_date: "2026-12-01", nurse_id: nurse.id })
    .select("id")
    .single();
  patientId = made.data!.id;
});

afterAll(async () => {
  await fixture.destroy();
});

describe("adding and removing notes", () => {
  it("lets the patient's nurse add a note with their own name on it", async () => {
    await InstructionService.add(nurse.db, staffOf(nurse, "nurse"), patientId, "next_call", "Ask about the stitches");
    await InstructionService.add(nurse.db, staffOf(nurse, "nurse"), patientId, "every_call", "Ask about pain");
    const rows = await stored();
    expect(rows.map((row) => [row.scope, row.text, row.written_by])).toEqual([
      ["next_call", "Ask about the stitches", nurse.id],
      ["every_call", "Ask about pain", nurse.id],
    ]);
  });

  it("refuses a nurse who is not attached, through the service and directly", async () => {
    await expect(InstructionService.add(stranger.db, staffOf(stranger, "nurse"), patientId, "next_call", "Hello")).rejects.toBeInstanceOf(NotAllowedError);
    const direct = await stranger.db.from("instructions").insert({ hospital_id: fixture.hospitalId, patient_id: patientId, scope: "next_call", text: "Hello", written_by: stranger.id });
    expect(direct.error).not.toBeNull();
    const [first] = await stored();
    await expect(InstructionService.remove(stranger.db, staffOf(stranger, "nurse"), first.id)).rejects.toBeInstanceOf(NotAllowedError);
    expect((await stored()).every((row) => row.removed_at === null)).toBe(true);
  });

  it("refuses a note under someone else's name", async () => {
    const forged = await nurse.db.from("instructions").insert({ hospital_id: fixture.hospitalId, patient_id: patientId, scope: "next_call", text: "Forged", written_by: fixture.admin.id });
    expect(forged.error).not.toBeNull();
  });

  it("lets nobody rewrite a note's text, author, box or call, even the admin", async () => {
    const [first] = await stored();
    for (const person of [nurse, fixture.admin]) {
      for (const change of [{ text: "Changed" }, { written_by: fixture.admin.id }, { scope: "every_call" }, { used_in_call_id: null }, { patient_id: patientId }]) {
        const result = await person.db.from("instructions").update(change).eq("id", first.id).select("id");
        expect(result.error, JSON.stringify(change)).not.toBeNull();
      }
    }
    expect((await stored())[0].text).toBe("Ask about the stitches");
  });

  it("removes a note by setting removed_at, once, and cannot bring it back", async () => {
    const [first] = await stored();
    await InstructionService.remove(nurse.db, staffOf(nurse, "nurse"), first.id);
    expect((await stored())[0].removed_at).not.toBeNull();
    await expect(InstructionService.remove(nurse.db, staffOf(nurse, "nurse"), first.id)).rejects.toBeInstanceOf(InstructionChangeError);
    const revive = await nurse.db.from("instructions").update({ removed_at: null }).eq("id", first.id).select("id");
    expect(revive.data ?? []).toHaveLength(0);
    const listed = await InstructionService.forPatient(nurse.db, patientId);
    expect(listed.nextCall).toHaveLength(0);
    expect(listed.everyCall).toHaveLength(1);
    expect(listed.everyCall[0].writerName).toContain(tag);
  });

  it("cannot remove a note a call has already used, and lists it under used", async () => {
    const admin = SupabaseAdmin.client();
    const call = await admin.from("calls").insert({ hospital_id: fixture.hospitalId, patient_id: patientId, trigger: "schedule", scheduled_at: new Date(Date.now() + 86400000).toISOString() }).select("id").single();
    const note = await admin.from("instructions").insert({ hospital_id: fixture.hospitalId, patient_id: patientId, scope: "next_call", text: "Used one", written_by: nurse.id, used_in_call_id: call.data!.id }).select("id").single();
    await expect(InstructionService.remove(nurse.db, staffOf(nurse, "nurse"), note.data!.id)).rejects.toBeInstanceOf(InstructionChangeError);
    const listed = await InstructionService.forPatient(nurse.db, patientId);
    expect(listed.used.map((item) => item.text)).toEqual(["Used one"]);
    expect(listed.nextCall).toHaveLength(0);
  });
});

describe("what a note may contain", () => {
  it("refuses an empty note and one over 300 characters, and tidies spaces", () => {
    expect(() => InstructionService.text("   ")).toThrow(InvalidInputError);
    expect(() => InstructionService.text("a".repeat(301))).toThrow(/300/);
    expect(InstructionService.text("a".repeat(300))).toHaveLength(300);
    expect(InstructionService.text("  Ask   about\nstitches ")).toBe("Ask about stitches");
    expect(() => InstructionService.scope("sometimes")).toThrow(InvalidInputError);
  });

  it("still lets saving a patient and importing write their notes", async () => {
    const { PatientWriter } = await import("@/lib/patient/writer");
    const { HospitalService } = await import("@/lib/hospital/hospital");
    const hospital = await HospitalService.get(fixture.admin.db);
    const draft = {
      fullName: "Saved Patient", phone: "9000000022", surgeryName: "Knee replacement", dischargeDate: "2026-12-01", surgeryDate: null, doctorName: null, nurseName: null,
      language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: "Likes morning calls",
    };
    const saved = await PatientWriter.saveOne(fixture.admin.db, hospital, { patientId: null, expectedUpdatedAt: null, draft, conditionIds: [], doctorId: null, nurseId: null });
    const { data } = await SupabaseAdmin.client().from("instructions").select("text, scope").eq("patient_id", saved.id);
    expect(data).toEqual([{ text: "Likes morning calls", scope: "every_call" }]);
    const imported = await PatientWriter.importMany(fixture.admin.db, hospital, [{ row: 2, draft: { ...draft, fullName: "Imported One", phone: "9000000023", notes: "Prefers English" }, doctorId: null, nurseId: null }], [], new Date());
    expect(imported.added).toBe(1);
  });
});
