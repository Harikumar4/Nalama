import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { PatientService } from "@/lib/patient/patient";
import { PatientUtil } from "@/lib/patient/util";
import { PatientWriter } from "@/lib/patient/writer";
import { ResultLabelRule } from "@/lib/result/label";
import type { ResultKind } from "@/lib/result/type";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Db } from "@/lib/supabase/type";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

type Spec = {
  hours?: number;
  status?: string;
  answered?: boolean;
  end?: string | null;
  asha?: string;
  review?: string;
  reviewStatus?: string;
  runningMinutes?: number;
  goodbye?: boolean;
  staff?: string;
  safety?: number;
  alert?: string;
  seen?: boolean;
};

type Case = { name: string; kind: ResultKind | null; calls: Spec[]; own?: "other"; no?: string; phone?: string };

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}a`);
const two = new TestHospital(`${tag}b`);
const admin = SupabaseAdmin.client();
const ids = new Map<string, string>();
const names = new Map<string, string>();
let doctor: TestPerson;
let nurse: TestPerson;
let other: TestPerson;
let surgeryId = "";
let count = 0;

const cases: Case[] = [
  { name: "No call", kind: null, calls: [] },
  { name: "Red unseen 3h", kind: "red", calls: [{ review: "red", alert: "red", hours: 3 }] },
  { name: "Red unseen 5h", kind: "red", calls: [{ review: "red", alert: "red", hours: 5, safety: 1 }] },
  { name: "Red seen 9h", kind: "red", calls: [{ review: "red", alert: "red", seen: true, hours: 9 }] },
  { name: "Red seen 2h", kind: "red", calls: [{ review: "red", alert: "red", seen: true, hours: 2 }] },
  { name: "Red after an error", kind: "red", calls: [{ status: "failed", end: "error", review: "red", alert: "red", seen: true, hours: 12 }] },
  { name: "Yellow unseen", kind: "yellow", calls: [{ review: "yellow", alert: "yellow", hours: 4 }] },
  { name: "Yellow seen", kind: "yellow", calls: [{ review: "yellow", alert: "yellow", seen: true, safety: 2 }] },
  { name: "Green 6h", kind: "green", calls: [{ review: "green", hours: 6 }] },
  { name: "Green 1h", kind: "green", calls: [{ review: "green", hours: 1 }] },
  { name: "Green at the time limit", kind: "green", calls: [{ review: "green", end: "time_limit" }] },
  { name: "Green by goodbye", kind: "green", calls: [{ review: "green", end: "patient_hung_up", goodbye: true }] },
  { name: "Checks incomplete", kind: "checks_incomplete", calls: [{ review: "green", safety: 2 }] },
  { name: "Hung up", kind: "not_complete", calls: [{ review: "green", end: "patient_hung_up", goodbye: false }] },
  { name: "Goodbye with three answers", kind: "not_complete", calls: [{ review: "green", end: "patient_hung_up", goodbye: true, safety: 3 }] },
  { name: "Opted out", kind: "not_complete", calls: [{ review: "green", end: "opted_out" }] },
  { name: "Failed with no reason", kind: "not_complete", calls: [{ status: "failed", end: null, review: "green" }] },
  { name: "Said nothing", kind: "not_complete", calls: [{ reviewStatus: "skipped", end: "silent", safety: 0 }] },
  { name: "Being read", kind: "reading", calls: [{ reviewStatus: "running" }] },
  { name: "Read for too long", kind: "not_ready", calls: [{ reviewStatus: "running", runningMinutes: 9 }] },
  { name: "Reading failed", kind: "not_ready", calls: [{ reviewStatus: "failed", end: "dropped" }] },
  { name: "Never read", kind: "not_ready", calls: [{ reviewStatus: "none" }] },
  { name: "Read with no level", kind: "not_ready", calls: [{ reviewStatus: "ready" }] },
  { name: "Staff green over red", kind: "green", calls: [{ review: "red", alert: "red", staff: "green" }] },
  { name: "Staff red over green", kind: "red", calls: [{ review: "green", staff: "red" }] },
  { name: "Staff yellow, reading failed", kind: "yellow", calls: [{ reviewStatus: "failed", staff: "yellow" }] },
  { name: "Asha yellow, being read", kind: "yellow", calls: [{ reviewStatus: "running", asha: "yellow", alert: "yellow" }] },
  { name: "Asha green, reading failed", kind: "green", calls: [{ reviewStatus: "failed", asha: "green" }] },
  { name: "Raised after the call", kind: "red", calls: [{ asha: "yellow", review: "red", alert: "red", seen: true }] },
  { name: "Never answered", kind: null, calls: [{ status: "missed", answered: false, end: null, reviewStatus: "none" }] },
  { name: "Old red, new green", kind: "green", calls: [{ review: "red", alert: "red", hours: 30 }, { review: "green", hours: 2 }] },
  { name: "Old red, live now", kind: "red", calls: [{ review: "red", alert: "red", hours: 20 }, { status: "in_progress", reviewStatus: "none", hours: 0 }] },
  { name: "Other nurse red", kind: "red", calls: [{ review: "red", alert: "red", hours: 7 }], own: "other" },
  { name: "50%_Test", kind: null, calls: [] },
  { name: "Back\\slash", kind: null, calls: [] },
  { name: "Under_score", kind: null, calls: [] },
  { name: "Underxscore", kind: null, calls: [] },
  { name: 'Quote"d, (name)', kind: null, calls: [] },
  { name: "Numbered", kind: null, calls: [], no: "MRN-77%" },
  { name: "Phoned", kind: null, calls: [], phone: "9876512345" },
];

const ago = (minutes: number): string => new Date(Date.now() - minutes * 60000).toISOString();

const addPatient = async (item: Case): Promise<string> => {
  count += 1;
  const made = await admin
    .from("patients")
    .insert({
      hospital_id: one.hospitalId,
      full_name: item.name,
      phone: item.phone ?? `9${String(200000000 + count)}`,
      surgery_id: surgeryId,
      discharge_date: "2026-12-10",
      doctor_id: doctor.id,
      nurse_id: item.own === "other" ? other.id : nurse.id,
      hospital_patient_no: item.no ?? null,
      created_at: ago(5000 - count),
    })
    .select("id")
    .single();
  expect(made.error).toBeNull();
  return made.data!.id;
};

const addCall = async (patientId: string, spec: Spec): Promise<void> => {
  const hours = spec.hours ?? 1;
  const live = spec.status === "in_progress";
  const made = await admin
    .from("calls")
    .insert({
      hospital_id: one.hospitalId,
      patient_id: patientId,
      trigger: "call_now",
      scheduled_at: ago(hours * 60 + 2),
      status: spec.status ?? "completed",
      answered_at: spec.answered === false ? null : ago(hours * 60 + 1),
      ended_at: live ? null : ago(hours * 60),
      end_reason: live ? null : spec.end === undefined ? "finished" : spec.end,
      language: "en",
      asha_level: spec.asha ?? null,
      review_level: spec.review ?? null,
      review_status: spec.reviewStatus ?? "ready",
      review_started_at: spec.reviewStatus === "running" ? ago(spec.runningMinutes ?? 1) : null,
      said_goodbye: spec.goodbye ?? null,
      staff_level: spec.staff ?? null,
      staff_level_by: spec.staff ? nurse.id : null,
      staff_level_at: spec.staff ? ago(0) : null,
    })
    .select("id")
    .single();
  expect(made.error).toBeNull();
  const callId = made.data!.id;
  const questions = ["wound", "pain", "fever", "medicines"].map((topic, at) => ({ hospital_id: one.hospitalId, call_id: callId, position: at + 1, question: topic, source: "basic", topic, answered: at < (spec.safety ?? 4) }));
  expect((await admin.from("plan_questions").insert(questions)).error).toBeNull();
  if (!spec.alert) return;
  const alert = await admin.from("alerts").insert({ hospital_id: one.hospitalId, call_id: callId, level: spec.alert, seen_by: spec.seen ? nurse.id : null, seen_at: spec.seen ? ago(0) : null });
  expect(alert.error).toBeNull();
};

const plainOrder = async (): Promise<string[]> => {
  const { data } = await admin.from("patients").select("id").eq("hospital_id", one.hospitalId).order("created_at", { ascending: false }).order("id");
  return (data ?? []).map((row) => row.id);
};

const listed = async (db: Db, search = "", page = 1, size = 200) => PatientUtil.listed((await db.rpc("patient_list", { p_search: search, p_page: page, p_size: size })).data);

const found = async (db: Db, search: string): Promise<string[]> => (await PatientService.list(db, search, 1)).items.map((item) => item.fullName).sort();

beforeAll(async () => {
  await one.create();
  await two.create();
  doctor = await one.join("doctor", "doc");
  nurse = await one.join("nurse", "nur");
  other = await one.join("nurse", "oth");
  const hospital = await HospitalService.get(one.admin.db);
  const first = await PatientWriter.saveOne(one.admin.db, hospital, {
    patientId: null,
    expectedUpdatedAt: null,
    draft: { fullName: "First Patient", phone: "9000000511", surgeryName: "Knee replacement", dischargeDate: "2026-12-10", surgeryDate: null, doctorName: null, nurseName: null, language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: null },
    conditionIds: [],
    doctorId: doctor.id,
    nurseId: nurse.id,
  });
  surgeryId = (await admin.from("patients").select("surgery_id").eq("id", first.id).single()).data!.surgery_id;
  ids.set("First Patient", first.id);
  names.set(first.id, "First Patient");
  for (const item of cases) {
    const id = await addPatient(item);
    ids.set(item.name, id);
    names.set(id, item.name);
    for (const spec of item.calls) await addCall(id, spec);
  }
}, 120000);

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("the patient list", () => {
  it("gives every kind of row the rank its label has, so the database and the label rule agree", async () => {
    const now = new Date();
    const list = await listed(one.admin.db);
    expect(list.total).toBe(cases.length + 1);
    for (const item of list.items) {
      const label = item.call ? ResultLabelRule.label(PatientUtil.resultFacts(item.call), now) : null;
      const expected = cases.find((entry) => entry.name === names.get(item.patient_id))?.kind ?? null;
      expect([names.get(item.patient_id), label?.kind ?? null]).toEqual([names.get(item.patient_id), expected]);
      expect([names.get(item.patient_id), item.rank]).toEqual([names.get(item.patient_id), PatientUtil.resultRank(label)]);
    }
    const ranks = list.items.map((item) => item.rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });

  it("puts red first with the oldest unseen on top, and the rest in the plain order", async () => {
    const list = await listed(one.admin.db);
    const order = list.items.map((item) => names.get(item.patient_id));
    expect(order.slice(0, 4)).toEqual(["Old red, live now", "Other nurse red", "Red unseen 5h", "Red unseen 3h"]);
    expect(order.indexOf("Red seen 2h")).toBeLessThan(order.indexOf("Red seen 9h"));
    expect(order.indexOf("Red after an error")).toBeLessThan(order.indexOf("Yellow unseen"));
    expect(order.indexOf("Yellow unseen")).toBeLessThan(order.indexOf("Yellow seen"));
    expect(order.indexOf("Yellow seen")).toBeLessThan(order.indexOf("Checks incomplete"));
    expect(order.indexOf("Checks incomplete")).toBeLessThan(order.indexOf("Green 1h"));
    expect(order.indexOf("Green 1h")).toBeLessThan(order.indexOf("Green 6h"));
    const rest = list.items.filter((item) => item.rank === 4).map((item) => item.patient_id);
    expect(rest).toEqual((await plainOrder()).filter((id) => rest.includes(id)));
    expect(await listed(one.admin.db)).toEqual(list);
  });

  it("shows the label, and Not seen yet only on an unseen red", async () => {
    const page = await PatientService.list(nurse.db, "", 1);
    const byName = new Map(page.items.map((item) => [item.fullName, item]));
    expect(byName.get("Red unseen 3h")?.result?.kind).toBe("red");
    expect(byName.get("Red unseen 3h")?.unseenSince).not.toBeNull();
    expect(byName.get("Red seen 2h")?.unseenSince).toBeNull();
    expect(byName.get("Yellow unseen")?.unseenSince).toBeNull();
    expect(byName.get("Staff green over red")?.unseenSince).toBeNull();
    expect(byName.get("Staff red over green")?.result?.tags.some((text) => text.startsWith("Changed by "))).toBe(true);
    expect(byName.get("No call")?.result).toBeNull();
    expect(byName.get("First Patient")?.surgeryName).toBe("Knee replacement");
    expect(byName.get("Other nurse red")?.result).toBeNull();
  });

  it("gives staff who don't care for a patient no label and the plain order", async () => {
    const plain = await plainOrder();
    const theirs = ids.get("Other nurse red")!;
    const list = await listed(other.db);
    expect(list.items.filter((item) => item.call).map((item) => item.patient_id)).toEqual([theirs]);
    expect(list.items[0].patient_id).toBe(theirs);
    expect(list.items.slice(1).map((item) => item.patient_id)).toEqual(plain.filter((id) => id !== theirs));
    expect(list.items.slice(1).every((item) => item.rank === 4)).toBe(true);
    const own = await listed(nurse.db);
    const full = await listed(one.admin.db);
    expect(own.items.find((item) => item.patient_id === theirs)?.call).toBeNull();
    expect(own.items.filter((item) => item.patient_id !== theirs).map((item) => item.patient_id)).toEqual(full.items.filter((item) => item.patient_id !== theirs).map((item) => item.patient_id));
    expect((await listed(two.admin.db)).total).toBe(0);
    expect((await TestHospital.anonClient().rpc("patient_list", { p_search: "", p_page: 1, p_size: 50 })).error).not.toBeNull();
  });

  it("searches as before, with the characters people type", async () => {
    for (const db of [one.admin.db, nurse.db, other.db]) {
      expect(await found(db, "50%_")).toEqual(["50%_Test"]);
      expect(await found(db, "%")).toEqual(["50%_Test", "Numbered"]);
      expect(await found(db, "_")).toEqual(["50%_Test", "Under_score"]);
      expect(await found(db, "under_s")).toEqual(["Under_score"]);
      expect(await found(db, "UNDER")).toEqual(["Under_score", "Underxscore"]);
      expect(await found(db, "\\")).toEqual(["Back\\slash"]);
      expect(await found(db, '"d, (')).toEqual(['Quote"d, (name)']);
      expect(await found(db, "mrn-77")).toEqual(["Numbered"]);
      expect(await found(db, "98765-12345")).toEqual(["Phoned"]);
      expect(await found(db, "98")).toEqual([]);
      expect(await found(db, "  first patient  ")).toEqual(["First Patient"]);
      expect(await found(db, "nobody at all")).toEqual([]);
    }
    const reds = await listed(one.admin.db, "red");
    const full = await listed(one.admin.db);
    expect(reds.items.map((item) => item.patient_id)).toEqual(full.items.filter((item) => /red/i.test(names.get(item.patient_id) ?? "")).map((item) => item.patient_id));
  });

  it("keeps one order across pages, and the total past the last page", async () => {
    const full = await listed(one.admin.db);
    const joined: string[] = [];
    for (let page = 1; page <= Math.ceil(full.total / 7); page++) joined.push(...(await listed(one.admin.db, "", page, 7)).items.map((item) => item.patient_id));
    expect(joined).toEqual(full.items.map((item) => item.patient_id));
    const past = await PatientService.list(one.admin.db, "", 99);
    expect(past.items).toEqual([]);
    expect(past.total).toBe(full.total);
  });
});
