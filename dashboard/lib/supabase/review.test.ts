import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { PatientWriter } from "@/lib/patient/writer";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database";
import type { Row } from "@/lib/supabase/type";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

type Claim = { status: string; attempt?: number; call?: { language: string | null; end_reason: string | null; days_since_discharge: number; surgery: string; conditions: string[] }; lines?: { position: number; speaker: string; text: string }[] };

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}a`);
const two = new TestHospital(`${tag}b`);
const admin = SupabaseAdmin.client();
let doctor: TestPerson;
let nurse: TestPerson;
let other: TestPerson;
let hospital: Row<"hospitals">;
let patientId = "";
let callId = "";

const result = (change: Record<string, Json> = {}): Json => ({
  model: "test-model",
  prompt: "review-1",
  level: "yellow",
  headline: "Wound leaking since yesterday",
  summary: "The wound is leaking.",
  said_goodbye: true,
  problems: [
    { position: 1, symptom: "Water coming from the wound", level: "yellow", reason: "A leaking wound needs a look.", line: 2, quote: "Water is coming", quote_english: null, quote_found: true, ask_next: "Has the leaking stopped?" },
    { position: 2, symptom: "Chest pain", level: "red", reason: "May be an emergency.", line: 99, quote: "nenju vali", quote_english: "chest pain", quote_found: true, ask_next: "Any more chest pain?" },
  ],
  safety: [
    { topic: "wound", answered: true },
    { topic: "pain", answered: false },
    { topic: "fever", answered: false },
    { topic: "medicines", answered: true },
  ],
  patient_questions: [{ position: 1, question: "Can I take a bath?", line: 4, quote: "Can I take a bath?" }],
  ...change,
});

const endedCall = async (lines = true): Promise<string> => {
  const now = new Date().toISOString();
  const made = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: now, status: "completed", answered_at: now, ended_at: now, end_reason: "finished", language: "en", started_by: nurse.id }).select("id").single();
  expect(made.error).toBeNull();
  const id = made.data!.id;
  await admin.rpc("agent_save_line", { p_call_id: id, p_position: 1, p_speaker: "asha", p_text: "How is the wound?", p_said_at: now });
  if (!lines) return id;
  await admin.rpc("agent_save_line", { p_call_id: id, p_position: 2, p_speaker: "patient", p_text: "Water is coming from the wound", p_said_at: now });
  await admin.rpc("agent_save_line", { p_call_id: id, p_position: 3, p_speaker: "asha", p_text: "Anything else?", p_said_at: now });
  await admin.rpc("agent_save_line", { p_call_id: id, p_position: 4, p_speaker: "patient", p_text: "Can I take a bath?", p_said_at: now });
  return id;
};

const claim = async (id: string): Promise<Claim> => (await admin.rpc("claim_review", { p_call_id: id })).data as Claim;

beforeAll(async () => {
  await one.create();
  await two.create();
  doctor = await one.join("doctor", "doc");
  nurse = await one.join("nurse", "nur");
  other = await one.join("nurse", "oth");
  hospital = await HospitalService.get(one.admin.db);
  const saved = await PatientWriter.saveOne(one.admin.db, hospital, {
    patientId: null,
    expectedUpdatedAt: null,
    draft: { fullName: "Lakshmi Devi", phone: "9000000411", surgeryName: "Knee replacement", dischargeDate: "2026-12-10", surgeryDate: null, doctorName: null, nurseName: null, language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: "Ask about sleep" },
    conditionIds: [],
    doctorId: doctor.id,
    nurseId: nurse.id,
  });
  patientId = saved.id;
  callId = await endedCall();
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("reading a finished call", () => {
  it("cannot be claimed, saved or failed by anyone signed in, or signed out", async () => {
    for (const db of [one.admin.db, doctor.db, nurse.db, other.db, two.admin.db, TestHospital.anonClient()]) {
      expect((await db.rpc("claim_review", { p_call_id: callId })).error?.code).toBe("42501");
      expect((await db.rpc("save_review", { p_call_id: callId, p_attempt: 1, p_result: result() })).error?.code).toBe("42501");
      expect((await db.rpc("fail_review", { p_call_id: callId, p_attempt: 1 })).error?.code).toBe("42501");
    }
    expect((await admin.from("calls").select("review_status, review_attempts").eq("id", callId).single()).data).toEqual({ review_status: "none", review_attempts: 0 });
  });

  it("skips a call where the patient said nothing", async () => {
    const silent = await endedCall(false);
    expect(await claim(silent)).toEqual({ status: "skipped" });
    expect(await claim(silent)).toEqual({ status: "refused" });
    expect((await admin.from("calls").select("review_status, review_attempts").eq("id", silent).single()).data).toEqual({ review_status: "skipped", review_attempts: 0 });
  });

  it("gives one of two claims made together, with what the reader needs and nothing that names the patient", async () => {
    const both = await Promise.all([claim(callId), claim(callId)]);
    expect(both.map((reply) => reply.status).sort()).toEqual(["claimed", "refused"]);
    const won = both.find((reply) => reply.status === "claimed")!;
    expect(won.attempt).toBe(1);
    expect(won.call).toMatchObject({ language: "en", end_reason: "finished", surgery: "Knee replacement", conditions: [] });
    expect(won.lines).toHaveLength(4);
    expect(won.lines![1]).toEqual({ position: 2, speaker: "patient", text: "Water is coming from the wound" });
    const text = JSON.stringify(won);
    expect(text).not.toContain("Lakshmi");
    expect(text).not.toContain("9000000411");
    expect(text).not.toContain(patientId);
    expect(text).not.toContain(callId);
  });

  it("takes a try that has run for more than five minutes, and ignores a late answer from the older try", async () => {
    await admin.from("calls").update({ review_started_at: new Date(Date.now() - 6 * 60000).toISOString() }).eq("id", callId);
    expect(await claim(callId)).toMatchObject({ status: "claimed", attempt: 2 });
    expect((await admin.rpc("save_review", { p_call_id: callId, p_attempt: 1, p_result: result() })).data).toBe(false);
    expect((await admin.rpc("fail_review", { p_call_id: callId, p_attempt: 1 })).data).toBe(false);
    expect((await admin.from("call_symptoms").select("id").eq("call_id", callId)).data).toEqual([]);
    expect((await admin.from("calls").select("review_status").eq("id", callId).single()).data?.review_status).toBe("running");
  });

  it("refuses a result with an unknown level and saves nothing", async () => {
    expect((await admin.rpc("save_review", { p_call_id: callId, p_attempt: 2, p_result: result({ level: "purple" }) })).error?.message).toBe("nalama:bad_review");
    expect((await admin.from("calls").select("review_status").eq("id", callId).single()).data?.review_status).toBe("running");
  });

  it("saves the result once, with the alert, the next-call items and the four safety answers", async () => {
    expect((await admin.rpc("save_review", { p_call_id: callId, p_attempt: 2, p_result: result() })).data).toBe(true);
    expect((await admin.rpc("save_review", { p_call_id: callId, p_attempt: 2, p_result: result() })).data).toBe(false);
    const call = await admin.from("calls").select("level, review_level, asha_level, staff_level, level_reason, summary, said_goodbye, review_status, review_model, review_prompt").eq("id", callId).single();
    expect(call.data).toEqual({ level: "red", review_level: "red", asha_level: null, staff_level: null, level_reason: "Wound leaking since yesterday", summary: "The wound is leaking.", said_goodbye: true, review_status: "ready", review_model: "test-model", review_prompt: "review-1" });
    const problems = (await admin.from("call_symptoms").select("position, level, quote_found, turn_id, quote_english").eq("call_id", callId).order("position")).data!;
    expect(problems.map((row) => [row.position, row.level, row.quote_found, row.turn_id !== null, row.quote_english])).toEqual([[1, "yellow", true, true, null], [2, "red", false, false, "chest pain"]]);
    expect((await admin.from("alerts").select("level, seen_by").eq("call_id", callId)).data).toEqual([{ level: "red", seen_by: null }]);
    const items = (await admin.from("instructions").select("text, scope, written_by, quote").eq("from_call_id", callId).order("text")).data;
    expect(items).toEqual([
      { text: "Any more chest pain?", scope: "next_call", written_by: null, quote: "nenju vali" },
      { text: "Has the leaking stopped?", scope: "next_call", written_by: null, quote: "Water is coming" },
    ]);
    const safety = (await admin.from("plan_questions").select("topic, answered, source, asked_at").eq("call_id", callId).order("position")).data;
    expect(safety).toEqual([
      { topic: "wound", answered: true, source: "basic", asked_at: null },
      { topic: "pain", answered: false, source: "basic", asked_at: null },
      { topic: "fever", answered: false, source: "basic", asked_at: null },
      { topic: "medicines", answered: true, source: "basic", asked_at: null },
    ]);
    expect((await admin.from("patient_questions").select("position, question").eq("call_id", callId)).data).toEqual([{ position: 1, question: "Can I take a bath?" }]);
    expect(await claim(callId)).toEqual({ status: "refused" });
  });

  it("stops after five tries", async () => {
    const id = await endedCall();
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      expect(await claim(id)).toMatchObject({ status: "claimed", attempt });
      expect((await admin.rpc("fail_review", { p_call_id: id, p_attempt: attempt })).data).toBe(true);
    }
    expect(await claim(id)).toEqual({ status: "refused" });
  });

  it("can raise the level Asha gave and never lower it", async () => {
    const id = await endedCall();
    await admin.from("calls").update({ asha_level: "red" }).eq("id", id);
    await claim(id);
    expect((await admin.rpc("save_review", { p_call_id: id, p_attempt: 1, p_result: result({ level: "green", problems: [] }) })).data).toBe(true);
    expect((await admin.from("calls").select("level, asha_level, review_level").eq("id", id).single()).data).toEqual({ level: "red", asha_level: "red", review_level: "green" });
  });
});

describe("who can read and change the result", () => {
  it("shows what the patient said to the admin and the patient's own doctor and nurse, and to nobody else", async () => {
    for (const person of [one.admin, doctor, nurse]) {
      expect((await person.db.from("instructions").select("id").eq("from_call_id", callId)).data).toHaveLength(2);
      expect((await person.db.from("patient_questions").select("id").eq("call_id", callId)).data).toHaveLength(1);
      expect((await person.db.from("plan_questions").select("id").eq("call_id", callId)).data).toHaveLength(4);
      expect((await person.db.from("call_symptoms").select("id").eq("call_id", callId)).data).toHaveLength(2);
      expect((await person.db.from("alerts").select("id").eq("call_id", callId)).data).toHaveLength(1);
    }
    for (const db of [other.db, two.admin.db, TestHospital.anonClient()]) {
      expect((await db.from("instructions").select("id").eq("from_call_id", callId)).data ?? []).toEqual([]);
      expect((await db.from("patient_questions").select("id").eq("call_id", callId)).data ?? []).toEqual([]);
      expect((await db.from("plan_questions").select("id").eq("call_id", callId)).data ?? []).toEqual([]);
      expect((await db.from("call_symptoms").select("id").eq("call_id", callId)).data ?? []).toEqual([]);
      expect((await db.from("alerts").select("id").eq("call_id", callId)).data ?? []).toEqual([]);
    }
  });

  it("still shows staff notes to the whole hospital, and to no other hospital", async () => {
    expect((await other.db.from("instructions").select("text").eq("patient_id", patientId)).data).toEqual([{ text: "Ask about sleep" }]);
    expect((await two.admin.db.from("instructions").select("id").eq("patient_id", patientId)).data).toEqual([]);
  });

  it("does not let signed-in staff write the review columns or mark a note as coming from a call", async () => {
    for (const person of [one.admin, doctor, nurse, other]) {
      for (const change of [{ review_level: "green" }, { staff_level: "green" }, { asha_level: "green" }, { level: "green" }, { review_status: "none" }, { summary: "x" }, { said_goodbye: false }]) {
        expect((await person.db.from("calls").update(change).eq("id", callId)).error?.code).toBe("42501");
      }
      const base = { hospital_id: one.hospitalId, patient_id: patientId, scope: "next_call", text: "x", written_by: person.id };
      expect((await person.db.from("instructions").insert({ ...base, from_call_id: callId })).error?.code).toBe("42501");
      expect((await person.db.from("instructions").insert({ ...base, quote: "q" })).error?.code).toBe("42501");
      expect((await person.db.from("patient_questions").insert({ hospital_id: one.hospitalId, call_id: callId, position: 9, question: "x" })).error?.code).toBe("42501");
    }
    expect((await admin.from("calls").select("level").eq("id", callId).single()).data?.level).toBe("red");
  });

  it("counts only the patient's own doctor or nurse as having seen a result, and keeps the first", async () => {
    for (const db of [one.admin.db, other.db, two.admin.db]) {
      expect((await db.rpc("mark_call_seen", { p_call_id: callId })).data).toBe(false);
    }
    expect((await TestHospital.anonClient().rpc("mark_call_seen", { p_call_id: callId })).error?.code).toBe("42501");
    expect((await nurse.db.rpc("mark_call_seen", { p_call_id: callId })).data).toBe(true);
    expect((await doctor.db.rpc("mark_call_seen", { p_call_id: callId })).data).toBe(false);
    const alert = await admin.from("alerts").select("seen_by, seen_at").eq("call_id", callId).single();
    expect(alert.data?.seen_by).toBe(nurse.id);
    expect(alert.data?.seen_at).not.toBeNull();
  });

  it("lets a carer choose the level of a finished call, which then wins, and nobody else", async () => {
    expect((await other.db.rpc("set_call_level", { p_call_id: callId, p_level: "green" })).error?.code).toBe("42501");
    expect((await two.admin.db.rpc("set_call_level", { p_call_id: callId, p_level: "green" })).error?.code).toBe("42501");
    expect((await TestHospital.anonClient().rpc("set_call_level", { p_call_id: callId, p_level: "green" })).error?.code).toBe("42501");
    expect((await nurse.db.rpc("set_call_level", { p_call_id: callId, p_level: "blue" })).error?.message).toBe("nalama:bad_level");
    expect((await nurse.db.rpc("set_call_level", { p_call_id: callId, p_level: "green" })).data).toBe(true);
    const call = await admin.from("calls").select("level, staff_level, staff_level_by, review_level, asha_level, changed_by").eq("id", callId).single();
    expect(call.data).toEqual({ level: "green", staff_level: "green", staff_level_by: nurse.id, review_level: "red", asha_level: null, changed_by: null });
    expect((await one.admin.db.rpc("set_call_level", { p_call_id: callId, p_level: "yellow" })).data).toBe(true);
    expect((await admin.from("calls").select("level, staff_level_by").eq("id", callId).single()).data).toEqual({ level: "yellow", staff_level_by: one.admin.id });
  });

  it("does not set a level on a call that has not finished", async () => {
    const now = new Date().toISOString();
    const live = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: now, status: "in_progress", answered_at: now, started_by: nurse.id }).select("id").single();
    expect((await nurse.db.rpc("set_call_level", { p_call_id: live.data!.id, p_level: "red" })).data).toBe(false);
    expect(await claim(live.data!.id)).toEqual({ status: "refused" });
    await admin.rpc("agent_end_call", { p_call_id: live.data!.id, p_reason: "finished" });
  });

  it("lets a carer remove an item that came from a call", async () => {
    const removed = await doctor.db.from("instructions").update({ removed_at: new Date().toISOString() }).eq("from_call_id", callId).eq("text", "Any more chest pain?").select("id");
    expect(removed.data).toHaveLength(1);
    expect((await other.db.from("instructions").update({ removed_at: new Date().toISOString() }).eq("from_call_id", callId).select("id")).data).toEqual([]);
  });
});
