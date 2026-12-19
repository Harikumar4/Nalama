import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InvalidInputError, NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { SettingsForm } from "@/lib/hospital/form";
import { SettingsService } from "@/lib/hospital/settings";
import type { SettingsInput } from "@/lib/hospital/type";
import { ScheduleUtil } from "@/lib/schedule/util";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}s`);
const two = new TestHospital(`${tag}t`);
let nurse: TestPerson;
let patientId = "";

const staffOf = (fixture: TestHospital, person: TestPerson, role: SessionStaff["role"]): SessionStaff => ({ id: person.id, hospitalId: fixture.hospitalId, role, fullName: person.username, username: person.username });
const filled = (changes: Record<string, string> = {}): FormData => {
  const form = new FormData();
  const base: Record<string, string> = {
    hospitalName: "Renamed Hospital",
    city: "Madurai",
    phone: "0452 123456",
    emergencyPhone: "",
    defaultLanguage: "en",
    callingStart: "09:00",
    callingEnd: "18:00",
    callDays: "2, 7, 14",
    callTime: "10:30",
  };
  for (const [key, value] of Object.entries({ ...base, ...changes })) form.set(key, value);
  return form;
};
const input = (changes: Partial<SettingsInput> = {}): SettingsInput => ({ ...SettingsForm.parse(filled()), ...changes });
const hospital = async (fixture: TestHospital) => (await SupabaseAdmin.client().from("hospitals").select("*").eq("id", fixture.hospitalId).single()).data!;

beforeAll(async () => {
  await one.create();
  await two.create();
  nurse = await one.join("nurse", "nur");
  const topic = await one.admin.db.from("care_topics").insert({ hospital_id: one.hospitalId, kind: "surgery", name: "Knee replacement" }).select("id").single();
  patientId = (await one.admin.db.from("patients").insert({ hospital_id: one.hospitalId, full_name: "Own Patient", phone: "9000000051", surgery_id: topic.data!.id, discharge_date: "2026-12-01" }).select("id").single()).data!.id;
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("what the settings form accepts", () => {
  it("reads every field and uses 108 when the emergency number is empty", () => {
    expect(SettingsForm.parse(filled())).toEqual({
      name: "Renamed Hospital",
      city: "Madurai",
      phone: "0452123456",
      emergencyPhone: "108",
      defaultLanguage: "en",
      callingStart: "09:00",
      callingEnd: "18:00",
      callDays: [2, 7, 14],
      callTime: "10:30",
    });
  });

  it("refuses call days that are empty, repeated, fractional, out of range or more than ten", () => {
    for (const bad of ["", "0", "366", "2.5", "2, 2", "a, b", "-1", ...[`1,2,3,4,5,6,7,8,9,10,11`]]) {
      expect(() => SettingsForm.parse(filled({ callDays: bad })), bad).toThrow(InvalidInputError);
    }
    expect(SettingsForm.parse(filled({ callDays: "365, 1" })).callDays).toEqual([1, 365]);
    expect(SettingsForm.parse(filled({ callDays: "1,2,3,4,5,6,7,8,9,10" })).callDays).toHaveLength(10);
  });

  it("refuses a call time outside the calling hours, and hours that end before they start", () => {
    expect(() => SettingsForm.parse(filled({ callTime: "08:59" }))).toThrow(/inside the calling hours/);
    expect(() => SettingsForm.parse(filled({ callTime: "18:01" }))).toThrow(/inside the calling hours/);
    expect(() => SettingsForm.parse(filled({ callingStart: "18:00", callingEnd: "09:00" }))).toThrow(InvalidInputError);
  });

  it("uses the same checks as sign-up for the rest", () => {
    expect(() => SettingsForm.parse(filled({ hospitalName: " " }))).toThrow(InvalidInputError);
    expect(() => SettingsForm.parse(filled({ phone: "abc" }))).toThrow(InvalidInputError);
    expect(() => SettingsForm.parse(filled({ emergencyPhone: "12" }))).toThrow(InvalidInputError);
    expect(() => SettingsForm.parse(filled({ defaultLanguage: "fr" }))).toThrow(InvalidInputError);
  });
});

describe("saving settings", () => {
  it("saves as the admin and leaves calls already scheduled where they are", async () => {
    const when = ScheduleUtil.instant(ScheduleUtil.addDays(ScheduleUtil.local(new Date()).date, 3), "10:00");
    await SupabaseAdmin.client().from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "schedule", scheduled_at: when.toISOString() });
    const result = await SettingsService.save(one.admin.db, staffOf(one, one.admin, "admin"), input({ callingStart: "12:00", callingEnd: "18:00", callTime: "13:00" }));
    expect(result.outside).toBe(1);
    const saved = await hospital(one);
    expect(saved).toMatchObject({ name: "Renamed Hospital", city: "Madurai", default_language: "en", call_days: [2, 7, 14], emergency_phone: "108" });
    expect(saved.call_time.slice(0, 5)).toBe("13:00");
    const call = (await SupabaseAdmin.client().from("calls").select("scheduled_at").eq("patient_id", patientId)).data!;
    expect(new Date(call[0].scheduled_at).getTime()).toBe(when.getTime());
  });

  it("reports no calls outside the hours when they all fit", async () => {
    const result = await SettingsService.save(one.admin.db, staffOf(one, one.admin, "admin"), input({ callingStart: "09:00", callingEnd: "19:00", callTime: "10:00" }));
    expect(result.outside).toBe(0);
  });

  it("a nurse can't save settings, even by calling the service directly", async () => {
    const before = await hospital(one);
    await expect(SettingsService.save(nurse.db, staffOf(one, one.admin, "admin"), input({ name: "Hacked" }))).rejects.toBeInstanceOf(NotAllowedError);
    expect(await hospital(one)).toEqual(before);
  });

  it("an admin of another hospital can't change this hospital", async () => {
    const before = await hospital(one);
    await expect(SettingsService.save(two.admin.db, staffOf(one, two.admin, "admin"), input({ name: "Hacked" }))).rejects.toBeInstanceOf(NotAllowedError);
    expect(await hospital(one)).toEqual(before);
  });
});
