import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { PatientWriter } from "@/lib/patient/writer";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database";
import type { Row } from "@/lib/supabase/type";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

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

const problem = (symptom: string, level: string, quoteEnglish: string | null = null): Json => ({ symptom, level, reason: `Why ${symptom}`, quote_english: quoteEnglish });

const review = (change: Record<string, Json> = {}): Json => ({
  model: "test-model",
  prompt: "review-1",
  level: "yellow",
  headline: "Wound leaking since yesterday",
  summary: "The wound is leaking.",
  said_goodbye: true,
  problems: [{ position: 1, symptom: "Water coming from the wound", level: "yellow", reason: "A leaking wound needs a look.", line: 2, quote: "Water is coming", quote_english: null, quote_found: true, ask_next: "Has the leaking stopped?" }],
  safety: [],
  patient_questions: [],
  ...change,
});

const say = async (id: string, position: number, speaker: string, text: string): Promise<void> => {
  await admin.rpc("agent_save_line", { p_call_id: id, p_position: position, p_speaker: speaker, p_text: text, p_said_at: new Date().toISOString() });
};

const liveCall = async (): Promise<string> => {
  const now = new Date().toISOString();
  const made = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: now, status: "in_progress", answered_at: now, language: "en", started_by: nurse.id }).select("id").single();
  expect(made.error).toBeNull();
  const id = made.data!.id;
  await say(id, 1, "asha", "How is the wound?");
  await say(id, 2, "patient", "Water is coming from the wound");
  await say(id, 3, "asha", "Anything else?");
  await say(id, 4, "patient", "My chest hurts");
  return id;
};

const flag = async (id: string, position: number, problems: Json) => admin.rpc("agent_save_problems", { p_call_id: id, p_position: position, p_problems: problems });
const endCall = async (id: string, minutesAgo = 0) => admin.from("calls").update({ status: "completed", end_reason: "finished", ended_at: new Date(Date.now() - minutesAgo * 60000).toISOString() }).eq("id", id);
const symptoms = async (id: string) => (await admin.from("call_symptoms").select("position, symptom, level, quote, quote_found").eq("call_id", id).order("position")).data!;
const callRow = async (id: string) => (await admin.from("calls").select("level, asha_level, review_level, level_reason").eq("id", id).single()).data!;
const alertRow = async (id: string) => (await admin.from("alerts").select("level, seen_by").eq("call_id", id).maybeSingle()).data;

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
    draft: { fullName: "Lakshmi Devi", phone: "9000000511", surgeryName: "Knee replacement", dischargeDate: "2026-12-10", surgeryDate: null, doctorName: null, nurseName: null, language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: null },
    conditionIds: [],
    doctorId: doctor.id,
    nurseId: nurse.id,
  });
  patientId = saved.id;
  callId = await liveCall();
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("problems Asha saves during a call", () => {
  it("cannot be saved by anyone signed in, or signed out", async () => {
    for (const db of [one.admin.db, doctor.db, nurse.db, other.db, two.admin.db, TestHospital.anonClient()]) {
      expect((await db.rpc("agent_save_problems", { p_call_id: callId, p_position: 2, p_problems: [problem("x", "red")] })).error?.code).toBe("42501");
    }
    expect(await symptoms(callId)).toEqual([]);
  });

  it("refuses an unknown level, a line Asha said and a line not saved yet, and saves nothing", async () => {
    expect((await flag(callId, 2, [problem("x", "purple")])).error?.message).toBe("nalama:bad_problems");
    expect((await flag(callId, 2, { level: "red" })).error?.message).toBe("nalama:bad_problems");
    expect((await flag(callId, 1, [problem("x", "red")])).error?.message).toBe("nalama:not_patient_line");
    expect((await flag(callId, 9, [problem("x", "red")])).error?.message).toBe("nalama:line_not_saved");
    expect(await symptoms(callId)).toEqual([]);
    expect(await alertRow(callId)).toBeNull();
  });

  it("saves a yellow with the patient's own line, and the same line sent twice changes nothing", async () => {
    expect((await flag(callId, 2, [problem("Leaking wound", "yellow")])).data).toBe(true);
    expect((await flag(callId, 2, [problem("Something else", "red")])).data).toBe(true);
    expect(await symptoms(callId)).toEqual([{ position: 1, symptom: "Leaking wound", level: "yellow", quote: "Water is coming from the wound", quote_found: true }]);
    expect(await callRow(callId)).toEqual({ level: "yellow", asha_level: "yellow", review_level: null, level_reason: "Leaking wound" });
    expect(await alertRow(callId)).toEqual({ level: "yellow", seen_by: null });
  });

  it("gives one row when the same line is saved twice at the same moment", async () => {
    const id = callId;
    await say(id, 6, "patient", "I feel dizzy");
    const both = await Promise.all([flag(id, 6, [problem("Dizzy", "green")]), flag(id, 6, [problem("Dizzy", "green")])]);
    expect(both.map((reply) => reply.data)).toEqual([true, true]);
    expect((await symptoms(id)).map((row) => row.position)).toEqual([1, 2]);
  });

  it("raises to red at once for the patient's own staff only, and a seen alert counts as not seen again", async () => {
    expect((await nurse.db.rpc("mark_call_seen", { p_call_id: callId })).data).toBe(true);
    expect((await flag(callId, 4, [problem("Sore arm", "yellow"), problem("Chest pain", "red")])).data).toBe(true);
    expect(await callRow(callId)).toEqual({ level: "red", asha_level: "red", review_level: null, level_reason: "Chest pain" });
    expect(await alertRow(callId)).toEqual({ level: "red", seen_by: null });
    expect((await symptoms(callId)).map((row) => row.position)).toEqual([1, 2, 3, 4]);
    for (const person of [one.admin, doctor, nurse]) {
      expect((await person.db.from("calls").select("level").eq("id", callId).single()).data?.level).toBe("red");
      expect((await person.db.from("alerts").select("level").eq("call_id", callId)).data).toEqual([{ level: "red" }]);
    }
    for (const db of [other.db, two.admin.db, TestHospital.anonClient()]) {
      expect((await db.from("calls").select("level").eq("id", callId)).data ?? []).toEqual([]);
      expect((await db.from("alerts").select("level").eq("call_id", callId)).data ?? []).toEqual([]);
      expect((await db.from("call_symptoms").select("id").eq("call_id", callId)).data ?? []).toEqual([]);
    }
  });

  it("never lowers the level, and keeps the first red as the reason", async () => {
    await say(callId, 8, "patient", "I am tired");
    expect((await flag(callId, 8, [problem("Tired", "yellow")])).data).toBe(true);
    expect(await callRow(callId)).toMatchObject({ level: "red", asha_level: "red", level_reason: "Chest pain" });
    expect((await alertRow(callId))?.level).toBe("red");
  });

  it("still saves just after the call ended, and not five minutes later", async () => {
    await endCall(callId);
    const id = await liveCall();
    await endCall(id, 2);
    expect((await flag(id, 4, [problem("Chest pain", "red")])).data).toBe(true);
    await endCall(id, 6);
    expect((await flag(id, 2, [problem("Leaking wound", "yellow")])).data).toBe(false);
    expect(await symptoms(id)).toHaveLength(1);
  });
});

describe("reading a call Asha flagged", () => {
  it("keeps Asha's red problems after the review's own when her level is more serious", async () => {
    expect((await admin.rpc("claim_review", { p_call_id: callId })).data).toMatchObject({ status: "claimed", attempt: 1 });
    await say(callId, 10, "patient", "I am sweating");
    expect((await flag(callId, 10, [problem("Sweating", "red")])).data).toBe(true);
    expect((await admin.rpc("save_review", { p_call_id: callId, p_attempt: 1, p_result: review() })).data).toBe(true);
    expect((await symptoms(callId)).map((row) => [row.position, row.symptom, row.level])).toEqual([[1, "Water coming from the wound", "yellow"], [2, "Chest pain", "red"], [3, "Sweating", "red"]]);
    expect(await callRow(callId)).toEqual({ level: "red", asha_level: "red", review_level: "yellow", level_reason: "Chest pain" });
    const items = (await admin.from("instructions").select("text").eq("from_call_id", callId).order("text")).data;
    expect(items).toEqual([{ text: "Ask about: Chest pain" }, { text: "Ask about: Sweating" }, { text: "Has the leaking stopped?" }]);
  });

  it("changes nothing once the review is ready", async () => {
    await say(callId, 12, "patient", "One more thing");
    expect((await flag(callId, 12, [problem("Late", "red")])).data).toBe(false);
    expect(await symptoms(callId)).toHaveLength(3);
  });

  it("replaces Asha's problems when the review is as serious, and counts a raised alert as not seen", async () => {
    const id = await liveCall();
    expect((await flag(id, 2, [problem("Leaking wound", "yellow")])).data).toBe(true);
    expect((await nurse.db.rpc("mark_call_seen", { p_call_id: id })).data).toBe(true);
    await endCall(id);
    await admin.rpc("claim_review", { p_call_id: id });
    const result = review({ level: "red", headline: "Chest pain", problems: [{ symptom: "Chest pain", level: "red", reason: "May be an emergency.", line: 4, quote: "My chest hurts", quote_english: null, quote_found: true, ask_next: null }] });
    expect((await admin.rpc("save_review", { p_call_id: id, p_attempt: 1, p_result: result })).data).toBe(true);
    expect((await symptoms(id)).map((row) => [row.position, row.symptom])).toEqual([[1, "Chest pain"]]);
    expect(await callRow(id)).toEqual({ level: "red", asha_level: "yellow", review_level: "red", level_reason: "Chest pain" });
    expect(await alertRow(id)).toEqual({ level: "red", seen_by: null });
  });

  it("never shows red with no problem and no reason", async () => {
    const id = await liveCall();
    expect((await flag(id, 4, [problem("Chest pain", "red")])).data).toBe(true);
    await endCall(id);
    await admin.rpc("claim_review", { p_call_id: id });
    expect((await admin.rpc("save_review", { p_call_id: id, p_attempt: 1, p_result: review({ level: "green", headline: "No problems mentioned", problems: [] }) })).data).toBe(true);
    expect(await callRow(id)).toEqual({ level: "red", asha_level: "red", review_level: "green", level_reason: "Chest pain" });
    expect((await symptoms(id)).map((row) => [row.position, row.symptom])).toEqual([[1, "Chest pain"]]);
  });

  it("keeps the level a staff member chose as the one shown", async () => {
    const id = await liveCall();
    await endCall(id, 1);
    expect((await nurse.db.rpc("set_call_level", { p_call_id: id, p_level: "green" })).data).toBe(true);
    expect((await flag(id, 4, [problem("Chest pain", "red")])).data).toBe(true);
    expect(await callRow(id)).toMatchObject({ level: "green", asha_level: "red" });
    expect((await alertRow(id))?.level).toBe("red");
  });
});
