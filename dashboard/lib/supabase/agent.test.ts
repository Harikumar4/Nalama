import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { PatientWriter } from "@/lib/patient/writer";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Row } from "@/lib/supabase/type";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}a`);
const admin = SupabaseAdmin.client();
let doctor: TestPerson;
let nurse: TestPerson;
let other: TestPerson;
let hospital: Row<"hospitals">;
let patientId = "";
let callId = "";
let secondId = "";

const startCall = async (patient = patientId): Promise<string> => {
  const made = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patient, trigger: "call_now", scheduled_at: new Date().toISOString(), status: "in_progress", answered_at: new Date().toISOString(), language: "en", started_by: nurse.id }).select("id").single();
  expect(made.error).toBeNull();
  return made.data!.id;
};

beforeAll(async () => {
  await one.create();
  doctor = await one.join("doctor", "doc");
  nurse = await one.join("nurse", "nur");
  other = await one.join("nurse", "oth");
  hospital = await HospitalService.get(one.admin.db);
  const add = (phone: string) => PatientWriter.saveOne(one.admin.db, hospital, {
    patientId: null,
    expectedUpdatedAt: null,
    draft: { fullName: "Lakshmi Devi", phone, surgeryName: "TKR", dischargeDate: "2026-12-10", surgeryDate: null, doctorName: null, nurseName: null, language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: null },
    conditionIds: [],
    doctorId: doctor.id,
    nurseId: nurse.id,
  });
  patientId = (await add("9000000311")).id;
  secondId = (await add("9000000312")).id;
  callId = await startCall();
});

afterAll(async () => {
  await one.destroy();
});

describe("the agent's database functions", () => {
  it("cannot be called by anyone signed in, or signed out", async () => {
    for (const db of [one.admin.db, doctor.db, nurse.db, other.db, TestHospital.anonClient()]) {
      expect((await db.rpc("agent_load_call", { p_call_id: callId })).error?.code).toBe("42501");
      expect((await db.rpc("agent_save_line", { p_call_id: callId, p_position: 1, p_speaker: "asha", p_text: "x", p_said_at: new Date().toISOString() })).error?.code).toBe("42501");
      expect((await db.rpc("agent_save_timing", { p_call_id: callId, p_position: 1, p_end_of_speech_ms: 1, p_stt_ms: 1, p_llm_first_word_ms: 1, p_tts_first_sound_ms: 1, p_total_ms: 1 })).error?.code).toBe("42501");
      expect((await db.rpc("agent_end_call", { p_call_id: callId, p_reason: "finished" })).error?.code).toBe("42501");
      expect((await db.rpc("agent_call_state", { p_call_id: callId })).error?.code).toBe("42501");
      expect((await db.rpc("rejoin_call", { p_token: "x", p_call_id: callId })).error?.code).toBe("42501");
    }
    expect((await admin.from("transcript_turns").select("id").eq("call_id", callId)).data).toEqual([]);
  });

  it("loads the name, the hospital and the language, and marks that Asha joined", async () => {
    const reply = (await admin.rpc("agent_load_call", { p_call_id: callId })).data as { found: boolean; patient_name: string; hospital_name: string; language: string };
    expect(reply).toMatchObject({ found: true, patient_name: "Lakshmi Devi", hospital_name: `Test Hospital ${tag}a`, language: "en" });
    const row = await admin.from("calls").select("asha_joined_at").eq("id", callId).single();
    expect(row.data?.asha_joined_at).not.toBeNull();
  });

  it("does not load a call that is not going on", async () => {
    const done = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: new Date().toISOString(), status: "missed" }).select("id").single();
    expect((await admin.rpc("agent_load_call", { p_call_id: done.data!.id })).data).toEqual({ found: false });
    expect((await admin.rpc("agent_load_call", { p_call_id: patientId })).data).toEqual({ found: false });
  });

  it("saves a line once however many times it is sent, and keeps lines in order", async () => {
    const at = new Date().toISOString();
    const first = await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 1, p_speaker: "asha", p_text: "Hello Lakshmi", p_said_at: at });
    const again = await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 1, p_speaker: "asha", p_text: "Different words", p_said_at: at });
    expect(first.error).toBeNull();
    expect(again.data).toBe(first.data);
    await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 3, p_speaker: "asha", p_text: "How is the knee?", p_said_at: at });
    await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 2, p_speaker: "patient", p_text: "Sore", p_said_at: at });
    const rows = (await admin.from("transcript_turns").select("position, speaker, text").eq("call_id", callId).order("position")).data;
    expect(rows).toEqual([
      { position: 1, speaker: "asha", text: "Hello Lakshmi" },
      { position: 2, speaker: "patient", text: "Sore" },
      { position: 3, speaker: "asha", text: "How is the knee?" },
    ]);
  });

  it("refuses a speaker that is neither Asha nor the patient", async () => {
    const bad = await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 9, p_speaker: "someone", p_text: "x", p_said_at: new Date().toISOString() });
    expect(bad.error).not.toBeNull();
  });

  it("saves timings against a line, with the search step empty", async () => {
    const saved = await admin.rpc("agent_save_timing", { p_call_id: callId, p_position: 3, p_end_of_speech_ms: 1000, p_stt_ms: 200, p_llm_first_word_ms: 700, p_tts_first_sound_ms: 300, p_total_ms: 2000 });
    expect(saved.data).toBe(true);
    expect((await admin.rpc("agent_save_timing", { p_call_id: callId, p_position: 77, p_end_of_speech_ms: 1, p_stt_ms: 1, p_llm_first_word_ms: 1, p_tts_first_sound_ms: 1, p_total_ms: 1 })).data).toBe(false);
    const row = await admin.from("reply_timings").select("search_ms, total_ms").eq("call_id", callId).single();
    expect(row.data).toEqual({ search_ms: null, total_ms: 2000 });
  });

  it("tells the agent whether a call is still going on", async () => {
    const live = await startCall(secondId);
    expect((await admin.rpc("agent_call_state", { p_call_id: live })).data).toBe(true);
    await admin.rpc("agent_end_call", { p_call_id: live, p_reason: "patient_hung_up" });
    expect((await admin.rpc("agent_call_state", { p_call_id: live })).data).toBe(false);
    expect((await nurse.db.rpc("agent_call_state", { p_call_id: live })).error?.code).toBe("42501");
  });

  it("marks a call that ended in error as failed, and keeps that first reason", async () => {
    const broken = await startCall(secondId);
    expect((await admin.rpc("agent_end_call", { p_call_id: broken, p_reason: "error" })).data).toBe(true);
    expect((await admin.rpc("agent_end_call", { p_call_id: broken, p_reason: "finished" })).data).toBe(false);
    const row = await admin.from("calls").select("status, end_reason").eq("id", broken).single();
    expect(row.data).toEqual({ status: "failed", end_reason: "error" });
  });

  it("keeps the first end reason, and refuses an unknown one", async () => {
    expect((await admin.rpc("agent_end_call", { p_call_id: callId, p_reason: "nonsense" })).error?.message).toBe("nalama:bad_end_reason");
    expect((await admin.rpc("agent_end_call", { p_call_id: callId, p_reason: "silent" })).data).toBe(true);
    expect((await admin.rpc("agent_end_call", { p_call_id: callId, p_reason: "dropped" })).data).toBe(false);
    const row = await admin.from("calls").select("status, end_reason, ended_at").eq("id", callId).single();
    expect(row.data).toMatchObject({ status: "completed", end_reason: "silent" });
    expect(row.data?.ended_at).not.toBeNull();
  });
});

describe("who can read what was said", () => {
  it("shows the transcript to the admin and the patient's own doctor and nurse, and to nobody else", async () => {
    for (const person of [one.admin, doctor, nurse]) {
      expect((await person.db.from("transcript_turns").select("id").eq("call_id", callId)).data).toHaveLength(3);
    }
    expect((await other.db.from("transcript_turns").select("id").eq("call_id", callId)).data).toEqual([]);
    expect((await TestHospital.anonClient().from("transcript_turns").select("id").eq("call_id", callId)).data ?? []).toEqual([]);
  });

  it("shows timings to the admin only", async () => {
    expect((await one.admin.db.from("reply_timings").select("id").eq("call_id", callId)).data).toHaveLength(1);
    for (const person of [doctor, nurse, other]) {
      expect((await person.db.from("reply_timings").select("id").eq("call_id", callId)).data).toEqual([]);
    }
  });

  it("lets a call that dropped be rejoined only while it is going on and Asha has joined", async () => {
    const live = await startCall();
    await admin.from("calls").update({ asha_joined_at: new Date().toISOString() }).eq("id", live);
    const { data } = await admin.from("patients").select("link_token").eq("id", patientId).single();
    expect((await admin.rpc("rejoin_call", { p_token: data!.link_token, p_call_id: live })).data).toEqual({ rejoin: true, call_id: live });
    expect((await admin.rpc("rejoin_call", { p_token: "wrong", p_call_id: live })).data).toEqual({ rejoin: false });
    await admin.rpc("agent_end_call", { p_call_id: live, p_reason: "dropped" });
    expect((await admin.rpc("rejoin_call", { p_token: data!.link_token, p_call_id: live })).data).toEqual({ rejoin: false });
  });
});
