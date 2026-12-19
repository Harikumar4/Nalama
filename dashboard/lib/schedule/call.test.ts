import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NotAllowedError } from "@/lib/auth/error";
import { HospitalService } from "@/lib/hospital/hospital";
import { CallChangeError } from "@/lib/schedule/error";
import { CallService } from "@/lib/schedule/call";
import { ScheduleUtil } from "@/lib/schedule/util";
import type { SessionStaff } from "@/lib/auth/type";
import type { Row } from "@/lib/supabase/type";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const fixture = new TestHospital(`${tag}c`);
let hospital: Row<"hospitals">;
let doctor: TestPerson;
let nurse: TestPerson;
let stranger: TestPerson;
let patientId = "";
let otherPatientId = "";

const staffOf = (person: TestPerson, role: SessionStaff["role"]): SessionStaff => ({ id: person.id, hospitalId: fixture.hospitalId, role, fullName: person.username, username: person.username });
const day = (offset: number, time: string): string => {
  const base = ScheduleUtil.local(new Date(Date.now() + offset * 86400000)).date;
  return `${base}T${time}`;
};
const calls = async (id = patientId) => {
  const { data } = await SupabaseAdmin.client().from("calls").select("id, scheduled_at, status, changed_by").eq("patient_id", id).eq("status", "scheduled").order("scheduled_at");
  return data ?? [];
};

beforeAll(async () => {
  await fixture.create();
  doctor = await fixture.join("doctor", "doc");
  nurse = await fixture.join("nurse", "nur");
  stranger = await fixture.join("nurse", "str");
  hospital = await HospitalService.get(fixture.admin.db);
  const topic = await fixture.admin.db.from("care_topics").insert({ hospital_id: fixture.hospitalId, kind: "surgery", name: "Knee replacement" }).select("id").single();
  const make = async (name: string, phone: string, withCarers: boolean) => {
    const made = await fixture.admin.db
      .from("patients")
      .insert({ hospital_id: fixture.hospitalId, full_name: name, phone, surgery_id: topic.data!.id, discharge_date: "2026-12-01", doctor_id: withCarers ? doctor.id : null, nurse_id: withCarers ? nurse.id : null })
      .select("id")
      .single();
    return made.data!.id;
  };
  patientId = await make("Own Patient", "9000000011", true);
  otherPatientId = await make("Other Patient", "9000000012", false);
});

afterAll(async () => {
  await fixture.destroy();
});

describe("who may change a patient's calls", () => {
  it("lets the patient's own nurse add a call and records who did it", async () => {
    await CallService.add(nurse.db, staffOf(nurse, "nurse"), hospital, patientId, day(3, "11:00"));
    const { data } = await SupabaseAdmin.client().from("calls").select("created_by").eq("patient_id", patientId).eq("scheduled_at", ScheduleUtil.parseWhen(day(3, "11:00"))!.toISOString()).single();
    expect(data?.created_by).toBe(nurse.id);
  });

  it("refuses a nurse who is not attached, through the service and directly", async () => {
    await expect(CallService.add(stranger.db, staffOf(stranger, "nurse"), hospital, patientId, day(4, "11:00"))).rejects.toBeInstanceOf(NotAllowedError);
    const direct = await stranger.db.from("calls").insert({ hospital_id: fixture.hospitalId, patient_id: patientId, trigger: "schedule", scheduled_at: ScheduleUtil.parseWhen(day(4, "12:00"))!.toISOString() });
    expect(direct.error).not.toBeNull();
    const [first] = await calls();
    const expected = { scheduledAt: first.scheduled_at, changedAt: null };
    await expect(CallService.move(stranger.db, staffOf(stranger, "nurse"), hospital, first.id, expected, day(5, "11:00"))).rejects.toBeInstanceOf(NotAllowedError);
    await expect(CallService.cancel(stranger.db, staffOf(stranger, "nurse"), first.id, expected)).rejects.toBeInstanceOf(NotAllowedError);
    const moved = await stranger.db.from("calls").update({ status: "cancelled" }).eq("id", first.id).select("id");
    expect(moved.data ?? []).toHaveLength(0);
    expect((await calls()).map((call) => call.id)).toContain(first.id);
  });

  it("refuses a nurse changing a patient with no carers attached", async () => {
    await expect(CallService.add(nurse.db, staffOf(nurse, "nurse"), hospital, otherPatientId, day(4, "11:00"))).rejects.toBeInstanceOf(NotAllowedError);
    await CallService.add(fixture.admin.db, staffOf(fixture.admin, "admin"), hospital, otherPatientId, day(4, "11:00"));
  });
});

describe("which times are refused", () => {
  it("refuses a time that has passed", async () => {
    await expect(CallService.add(fixture.admin.db, staffOf(fixture.admin, "admin"), hospital, patientId, day(-1, "11:00"))).rejects.toThrow(/hasn't passed/);
  });

  it("refuses a time outside calling hours, on both sides", async () => {
    const admin = staffOf(fixture.admin, "admin");
    await expect(CallService.add(fixture.admin.db, admin, hospital, patientId, day(2, "08:59"))).rejects.toThrow(/calling hours/);
    await expect(CallService.add(fixture.admin.db, admin, hospital, patientId, day(2, "19:01"))).rejects.toThrow(/calling hours/);
    await expect(CallService.add(fixture.admin.db, admin, hospital, patientId, day(2, "nonsense"))).rejects.toBeInstanceOf(CallChangeError);
  });

  it("refuses the same time twice for one patient, but not for two patients", async () => {
    const admin = staffOf(fixture.admin, "admin");
    await CallService.add(fixture.admin.db, admin, hospital, patientId, day(6, "10:30"));
    await expect(CallService.add(fixture.admin.db, admin, hospital, patientId, day(6, "10:30"))).rejects.toThrow(/already has a call/);
    await CallService.add(fixture.admin.db, admin, hospital, otherPatientId, day(6, "10:30"));
  });

  it("refuses a past time, an outside time and a double booking even when the database is called directly", async () => {
    const when = (text: string) => ScheduleUtil.parseWhen(text)!.toISOString();
    const insert = (iso: string) => nurse.db.from("calls").insert({ hospital_id: fixture.hospitalId, patient_id: patientId, trigger: "schedule", scheduled_at: iso });
    expect((await insert(when(day(-2, "11:00")))).error?.message).toBe("nalama:call_in_past");
    expect((await insert(when(day(7, "23:30")))).error?.message).toBe("nalama:outside_hours");
    await insert(when(day(7, "11:00")));
    expect((await insert(when(day(7, "11:00")))).error?.code).toBe("23505");
  });

  it("moving a call into someone else's slot is refused", async () => {
    const admin = staffOf(fixture.admin, "admin");
    const list = await calls();
    const [a, b] = list;
    await expect(CallService.move(fixture.admin.db, admin, hospital, a.id, { scheduledAt: a.scheduled_at, changedAt: null }, ScheduleUtil.local(new Date(b.scheduled_at)).date + "T" + ScheduleUtil.local(new Date(b.scheduled_at)).time)).rejects.toThrow(/already has a call/);
  });
});

describe("India time around midnight", () => {
  it("reads the clock and date in India, not in UTC", () => {
    expect(ScheduleUtil.local(new Date("2026-12-19T18:29:00Z"))).toEqual({ date: "2026-12-19", time: "23:59" });
    expect(ScheduleUtil.local(new Date("2026-12-19T18:30:00Z"))).toEqual({ date: "2026-12-20", time: "00:00" });
    expect(ScheduleUtil.parseWhen("2026-12-20T00:00")?.toISOString()).toBe("2026-12-19T18:30:00.000Z");
    expect(ScheduleUtil.parseWhen("2026-12-19T23:59")?.toISOString()).toBe("2026-12-19T18:29:00.000Z");
  });

  it("accepts the first and last minute of a hospital that calls all day, and stores the right moment", async () => {
    await fixture.admin.db.from("hospitals").update({ calling_start: "00:00", calling_end: "23:59" }).eq("id", fixture.hospitalId);
    const wide = await HospitalService.get(fixture.admin.db);
    const admin = staffOf(fixture.admin, "admin");
    await CallService.add(fixture.admin.db, admin, wide, patientId, day(9, "00:00"));
    await CallService.add(fixture.admin.db, admin, wide, patientId, day(9, "23:59"));
    const stored = (await calls()).map((call) => ScheduleUtil.local(new Date(call.scheduled_at)).time);
    expect(stored).toContain("00:00");
    expect(stored).toContain("23:59");
    await fixture.admin.db.from("hospitals").update({ calling_start: "09:00", calling_end: "19:00" }).eq("id", fixture.hospitalId);
  });
});

describe("two people changing one call", () => {
  it("gives one winner and one clear message when both move it", async () => {
    const list = await calls();
    const target = list.find((call) => ScheduleUtil.local(new Date(call.scheduled_at)).time === "11:00")!;
    const expected = { scheduledAt: target.scheduled_at, changedAt: null };
    const one = CallService.move(doctor.db, staffOf(doctor, "doctor"), hospital, target.id, expected, day(10, "12:00"));
    const two = CallService.move(nurse.db, staffOf(nurse, "nurse"), hospital, target.id, expected, day(10, "13:00"));
    const results = await Promise.allSettled([one, two]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const lost = results.find((result) => result.status === "rejected") as PromiseRejectedResult;
    expect(lost.reason).toBeInstanceOf(CallChangeError);
    expect(lost.reason.message).toMatch(/moved this call to .* while you had the page open/);
    const after = await calls();
    expect(after.filter((call) => call.id === target.id)).toHaveLength(1);
  });

  it("refuses to move or cancel a call that someone already cancelled, and says so", async () => {
    const [target] = await calls(otherPatientId);
    const expected = { scheduledAt: target.scheduled_at, changedAt: null };
    await CallService.cancel(fixture.admin.db, staffOf(fixture.admin, "admin"), target.id, expected);
    await expect(CallService.move(fixture.admin.db, staffOf(fixture.admin, "admin"), hospital, target.id, expected, day(12, "12:00"))).rejects.toThrow(/cancelled this call/);
    await expect(CallService.cancel(fixture.admin.db, staffOf(fixture.admin, "admin"), target.id, expected)).rejects.toThrow(/cancelled this call/);
  });

  it("does not let a cancelled call come back", async () => {
    const { data } = await SupabaseAdmin.client().from("calls").select("id").eq("patient_id", otherPatientId).eq("status", "cancelled");
    const revive = await fixture.admin.db.from("calls").update({ status: "scheduled" }).eq("id", data![0].id).select("id");
    expect(revive.data ?? []).toHaveLength(0);
  });
});

describe("what the page lists", () => {
  it("splits upcoming, not made and history, and names who added each call", async () => {
    const admin = SupabaseAdmin.client();
    const past = new Date(Date.now() - 3600000).toISOString();
    await admin.from("calls").insert({ hospital_id: fixture.hospitalId, patient_id: patientId, trigger: "schedule", scheduled_at: past });
    const listed = await CallService.forPatient(nurse.db, patientId, new Date());
    expect(listed.notMade).toHaveLength(1);
    expect(listed.upcoming.length).toBeGreaterThan(1);
    expect(listed.history).toHaveLength(0);
    const planned = listed.notMade[0];
    expect(planned.hasCreator).toBe(false);
    expect(listed.upcoming.some((call) => call.createdByName !== null)).toBe(true);
  });
});
