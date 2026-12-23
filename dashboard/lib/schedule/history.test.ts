import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { PatientWriter } from "@/lib/patient/writer";
import { CallService } from "@/lib/schedule/call";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Row } from "@/lib/supabase/type";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}h`);
const admin = SupabaseAdmin.client();
let doctor: TestPerson;
let nurse: TestPerson;
let other: TestPerson;
let hospital: Row<"hospitals">;
let patientId = "";
let callId = "";

const startCall = async (): Promise<string> => {
  const made = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: new Date().toISOString(), status: "in_progress", answered_at: new Date().toISOString(), language: "en", started_by: nurse.id }).select("id").single();
  expect(made.error).toBeNull();
  return made.data!.id;
};

beforeAll(async () => {
  await one.create();
  doctor = await one.join("doctor", "doc");
  nurse = await one.join("nurse", "nur");
  other = await one.join("nurse", "oth");
  hospital = await HospitalService.get(one.admin.db);
  const saved = await PatientWriter.saveOne(one.admin.db, hospital, {
    patientId: null,
    expectedUpdatedAt: null,
    draft: { fullName: "Lakshmi Devi", phone: "9000000311", surgeryName: "TKR", dischargeDate: "2026-12-10", surgeryDate: null, doctorName: null, nurseName: null, language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: null },
    conditionIds: [],
    doctorId: doctor.id,
    nurseId: nurse.id,
  });
  patientId = saved.id;
  callId = await startCall();
});

afterAll(async () => {
  await one.destroy();
});

describe("the call history", () => {
  it("is built from a call that the agent filled in", async () => {
    const at = new Date().toISOString();
    await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 1, p_speaker: "asha", p_text: "Hello", p_said_at: at });
    await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 2, p_speaker: "patient", p_text: "Sore", p_said_at: at });
    await admin.rpc("agent_save_line", { p_call_id: callId, p_position: 3, p_speaker: "asha", p_text: "Since when?", p_said_at: at });
    await admin.rpc("agent_save_timing", { p_call_id: callId, p_position: 3, p_end_of_speech_ms: 1000, p_stt_ms: 200, p_llm_first_word_ms: 700, p_tts_first_sound_ms: 300, p_total_ms: 2000 });
    await admin.rpc("agent_end_call", { p_call_id: callId, p_reason: "silent" });
  });

  it("builds the history with the transcript for carers and with timings for the admin only", async () => {
    const asNurse = await CallService.forPatient(nurse.db, patientId, new Date());
    const asAdmin = await CallService.forPatient(one.admin.db, patientId, new Date());
    const nurseCall = asNurse.history.find((call) => call.id === callId);
    const adminCall = asAdmin.history.find((call) => call.id === callId);
    expect(nurseCall?.lines).toHaveLength(3);
    expect(await CallService.forPatient(other.db, patientId, new Date()).then((calls) => calls.history.find((call) => call.id === callId)?.timings ?? [])).toEqual([]);
    expect(adminCall?.timings).toHaveLength(1);
    expect(nurseCall).toMatchObject({ trigger: "call_now", endReason: "silent", startedByName: expect.any(String) });
  });

  it("lists a Call now that was cancelled, but not a scheduled call that was", async () => {
    await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: new Date().toISOString(), status: "cancelled" });
    await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "schedule", scheduled_at: new Date(Date.now() + 86400000).toISOString(), status: "cancelled" });
    const calls = await CallService.forPatient(nurse.db, patientId, new Date());
    expect(calls.history.filter((call) => call.status === "cancelled")).toHaveLength(1);
  });

});
