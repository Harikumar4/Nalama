import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { TokenService } from "@/lib/livekit/token";
import { PatientWriter } from "@/lib/patient/writer";
import { PhoneConstant } from "@/lib/phone/constant";
import { PhoneRefusedError } from "@/lib/phone/error";
import { PhoneStaffService } from "@/lib/phone/staff";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Row } from "@/lib/supabase/type";
import { TestHospital } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}s`);
const admin = SupabaseAdmin.client();
let hospital: Row<"hospitals">;
let patientId = "";

beforeAll(async () => {
  await one.create();
  const doctor = await one.join("doctor", "doc");
  const nurse = await one.join("nurse", "nur");
  hospital = await HospitalService.get(one.admin.db);
  const saved = await PatientWriter.saveOne(one.admin.db, hospital, {
    patientId: null,
    expectedUpdatedAt: null,
    draft: { fullName: "Lakshmi Devi", phone: "9000000321", surgeryName: "TKR", dischargeDate: "2026-12-10", surgeryDate: null, doctorName: null, nurseName: null, language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: null },
    conditionIds: [],
    doctorId: doctor.id,
    nurseId: nurse.id,
  });
  patientId = saved.id;
});

afterAll(async () => {
  await one.destroy();
});

describe("the phone services", () => {
  it("asks once outside the calling hours", async () => {
    const hour = new Date(Date.now() + 5.5 * 3600 * 1000).getUTCHours();
    const [start, end] = hour < 12 ? ["20:00", "21:00"] : ["02:00", "03:00"];
    await admin.from("hospitals").update({ calling_start: start, calling_end: end }).eq("id", one.hospitalId);
    process.env.HOSPITAL_CALLS = PhoneConstant.FLAG_ON;
    await expect(PhoneStaffService.callNow(one.admin.db, patientId, false)).rejects.toBeInstanceOf(PhoneRefusedError);
    await admin.from("hospitals").update({ calling_start: "00:00", calling_end: "23:59" }).eq("id", one.hospitalId);
  });

  it("gets a room only the call's id names, a short life and no personal detail in its token", async () => {
    const made = await one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
    const id = made.data!;
    const grant = await TokenService.issueForCall(id);
    const payload = JSON.parse(Buffer.from(grant.token.split(".")[1], "base64url").toString("utf8")) as {
      exp: number; sub: string; video: { room: string }; roomConfig: { maxParticipants: number; agents: { agentName: string; metadata: string }[] };
    };
    expect(grant.room).toBe(`call-${id}`);
    expect(payload.video.room).toBe(`call-${id}`);
    expect(payload.exp - Date.now() / 1000).toBeLessThanOrEqual(125);
    expect(payload.roomConfig.maxParticipants).toBe(2);
    expect(payload.roomConfig.agents).toMatchObject([{ agentName: process.env.DISPATCH_NAME ?? "nalama", metadata: JSON.stringify({ call_id: id }) }]);
    const { data } = await admin.from("patients").select("link_token").eq("id", patientId).single();
    const link = data!.link_token;
    const text = JSON.stringify(payload);
    for (const secret of ["Lakshmi", "9000000301", `Test Hospital ${tag}p`, link]) expect(text).not.toContain(secret);
  });


  it("answers only while the flag is on", () => {
    expect(PhoneConstant.enabled()).toBe(process.env.HOSPITAL_CALLS === "on");
  });
});
