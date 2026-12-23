import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HospitalService } from "@/lib/hospital/hospital";
import { PatientWriter } from "@/lib/patient/writer";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Row } from "@/lib/supabase/type";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

type Answer = { answered: boolean; reason?: string };
type Check = { found: boolean; hospital?: string; call: { id: string; status: string } | null };
type Live = { page_open: boolean; call: { id: string; status: string } | null };
const json = <T,>(data: unknown): T => data as T;
const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}p`);
const two = new TestHospital(`${tag}q`);
const admin = SupabaseAdmin.client();
let doctor: TestPerson;
let nurse: TestPerson;
let other: TestPerson;
let hospital: Row<"hospitals">;
let patientId = "";
let bareId = "";
const phoneNumber = "9000000301";

const draft = (name: string, phone: string) => ({
  fullName: name, phone, surgeryName: "TKR", dischargeDate: "2026-12-10", surgeryDate: null, doctorName: null, nurseName: null,
  language: null, age: null, gender: null, medicines: null, hospitalPatientNo: null, conditionNames: [], notes: null,
});
const add = async (name: string, phone: string, doctorId: string | null, nurseId: string | null): Promise<string> => {
  const saved = await PatientWriter.saveOne(one.admin.db, hospital, { patientId: null, expectedUpdatedAt: null, draft: draft(name, phone), conditionIds: [], doctorId, nurseId });
  return saved.id;
};
const token = async (id = patientId): Promise<string> => {
  const { data } = await admin.from("patients").select("link_token").eq("id", id).single();
  return data!.link_token;
};
const ago = (seconds: number): string => new Date(Date.now() - seconds * 1000).toISOString();
const clean = async (): Promise<void> => {
  await admin.from("calls").delete().eq("patient_id", patientId).in("status", ["ringing", "in_progress", "missed", "declined", "cancelled", "failed", "completed"]);
};
const ring = async (): Promise<string> => {
  const made = await one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
  expect(made.error).toBeNull();
  return made.data!;
};
const patch = async (id: string, values: { status?: string; created_at?: string; answered_at?: string | null; asha_joined_at?: string | null }) => {
  const done = await admin.from("calls").update(values).eq("id", id);
  expect(done.error).toBeNull();
};
const status = async (id: string): Promise<{ status: string; end_reason: string | null }> => {
  const { data } = await admin.from("calls").select("status, end_reason").eq("id", id).single();
  return data!;
};

beforeAll(async () => {
  await one.create();
  await two.create();
  doctor = await one.join("doctor", "doc");
  nurse = await one.join("nurse", "nur");
  other = await one.join("nurse", "oth");
  hospital = await HospitalService.get(one.admin.db);
  patientId = await add("Lakshmi Devi", phoneNumber, doctor.id, nurse.id);
  bareId = await add("No Team", "9000000302", doctor.id, null);
});

afterEach(async () => {
  await clean();
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("who may press Call now", () => {
  it("refuses a nurse who is not the patient's, another hospital and someone signed out", async () => {
    for (const db of [other.db, two.admin.db, TestHospital.anonClient()]) {
      const refused = await db.rpc("call_now", { p_patient_id: patientId });
      expect(refused.error?.code).toBe("42501");
    }
    const cancel = await other.db.rpc("cancel_call", { p_call_id: patientId });
    expect(cancel.error?.code).toBe("42501");
    const replace = await other.db.rpc("replace_link", { p_patient_id: patientId });
    expect(replace.error?.code).toBe("42501");
    expect((await admin.from("calls").select("id").eq("patient_id", patientId).eq("trigger", "call_now")).data).toEqual([]);
  });

  it("lets the admin and the patient's own doctor and nurse, each saved as the one who started it", async () => {
    for (const person of [one.admin, doctor, nurse]) {
      const made = await person.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
      expect(made.error).toBeNull();
      const row = await admin.from("calls").select("started_by, trigger, status, language").eq("id", made.data!).single();
      expect(row.data).toMatchObject({ started_by: person.id, trigger: "call_now", status: "ringing", language: "ta" });
      expect((await person.db.rpc("cancel_call", { p_call_id: made.data! })).data).toBe(true);
    }
  });

  it("keeps the link, the wake-up channel and a call's details from staff, and from signed-out visitors", async () => {
    const id = await ring();
    expect((await nurse.db.from("patients").select("link_token").eq("id", patientId)).error).not.toBeNull();
    expect((await nurse.db.from("patients").select("ring_channel").eq("id", patientId)).error).not.toBeNull();
    expect((await other.db.from("calls").select("id").eq("id", id)).data).toEqual([]);
    expect((await nurse.db.from("calls").select("id").eq("id", id)).data?.length).toBe(1);
    expect((await other.db.rpc("live_call", { p_patient_id: patientId })).data).toBeNull();
    expect((await TestHospital.anonClient().from("patient_pages").select("patient_id")).data ?? []).toEqual([]);
    for (const fn of ["patient_check", "answer_call", "decline_call", "hang_up_call"] as const) {
      const args = fn === "patient_check" ? { p_token: "x" } : { p_token: "x", p_call_id: id };
      expect((await nurse.db.rpc(fn, args as never)).error?.code).toBe("42501");
      expect((await TestHospital.anonClient().rpc(fn, args as never)).error?.code).toBe("42501");
    }
    await clean();
  });
});

describe("what stops a call", () => {
  it("needs a doctor and a nurse", async () => {
    const refused = await one.admin.db.rpc("call_now", { p_patient_id: bareId, p_confirm_hours: true });
    expect(refused.error?.message).toBe("nalama:no_care_team");
  });

  it("refuses a number in blocked_numbers", async () => {
    const earlier = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: ago(3600), status: "completed" }).select("id").single();
    await admin.from("blocked_numbers").insert({ hospital_id: one.hospitalId, phone: phoneNumber, reason: "do_not_call", call_id: earlier.data!.id });
    const refused = await one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
    expect(refused.error?.message).toBe("nalama:blocked_number");
    await admin.from("blocked_numbers").delete().eq("hospital_id", one.hospitalId);
    await clean();
  });

  it("makes one call when two people press at once, and refuses another while it rings", async () => {
    const both = await Promise.all([
      one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true }),
      nurse.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true }),
    ]);
    expect(both.filter((reply) => reply.error === null)).toHaveLength(1);
    expect(both.filter((reply) => reply.error?.message === "nalama:call_in_progress")).toHaveLength(1);
    const again = await doctor.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
    expect(again.error?.message).toBe("nalama:call_in_progress");
    const direct = await admin.from("calls").insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: ago(0), status: "ringing" });
    expect(direct.error?.code).toBe("23505");
    await clean();
  });

  it("asks once outside the calling hours, then allows it", async () => {
    const hour = new Date(Date.now() + 5.5 * 3600 * 1000).getUTCHours();
    const [start, end] = hour < 12 ? ["20:00", "21:00"] : ["02:00", "03:00"];
    await admin.from("hospitals").update({ calling_start: start, calling_end: end }).eq("id", one.hospitalId);
    const asked = await one.admin.db.rpc("call_now", { p_patient_id: patientId });
    expect(asked.error?.message).toBe("nalama:outside_hours_confirm");
    expect((await admin.from("calls").select("id").eq("patient_id", patientId).eq("trigger", "call_now")).data).toEqual([]);
    const allowed = await one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
    expect(allowed.error).toBeNull();
    await admin.from("hospitals").update({ calling_start: "00:00", calling_end: "23:59" }).eq("id", one.hospitalId);
    await clean();
  });

  it("stops a hospital at its daily limit, counting missed and declined calls", async () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "call_now", scheduled_at: ago(60), status: i % 2 ? "missed" : "declined" }));
    expect((await admin.from("calls").insert(rows)).error).toBeNull();
    const refused = await one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
    expect(refused.error?.message).toBe("nalama:hospital_limit");
    await clean();
  });

  it("stops all hospitals together at their daily limit", async () => {
    const dayStart = new Date(Date.now() + 5.5 * 3600 * 1000);
    dayStart.setUTCHours(0, 0, 0, 0);
    const since = new Date(dayStart.getTime() - 5.5 * 3600 * 1000).toISOString();
    const { count } = await admin.from("calls").select("id", { count: "exact", head: true }).eq("trigger", "call_now").gte("created_at", since);
    const room = 40 - (count ?? 0);
    expect(room).toBeGreaterThanOrEqual(0);
    const filler = await admin.from("patients").select("id").eq("hospital_id", two.hospitalId).limit(1);
    let target = filler.data?.[0]?.id;
    if (!target) {
      const topic = await admin.from("care_topics").insert({ hospital_id: two.hospitalId, kind: "surgery", name: "Filler" }).select("id").single();
      const made = await admin.from("patients").insert({ hospital_id: two.hospitalId, full_name: "Filler", phone: "9000000303", surgery_id: topic.data!.id, discharge_date: "2026-12-01" }).select("id").single();
      target = made.data!.id;
    }
    if (room > 0) {
      const rows = Array.from({ length: room }, () => ({ hospital_id: two.hospitalId, patient_id: target!, trigger: "call_now", scheduled_at: ago(60), status: "missed" }));
      expect((await admin.from("calls").insert(rows)).error).toBeNull();
    }
    const refused = await one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
    expect(refused.error?.message).toBe("nalama:daily_limit");
    await admin.from("calls").delete().eq("hospital_id", two.hospitalId);
  });
});

describe("a call moving between states", () => {
  it("lets exactly one page answer, even at the same moment, and nobody answer twice", async () => {
    const id = await ring();
    const link = await token();
    const both = await Promise.all([admin.rpc("answer_call", { p_token: link, p_call_id: id }), admin.rpc("answer_call", { p_token: link, p_call_id: id })]);
    const replies = both.map((reply) => json<Answer>(reply.data!));
    expect(replies.filter((reply) => reply.answered)).toHaveLength(1);
    expect(replies.find((reply) => !reply.answered)).toMatchObject({ reason: "answered_elsewhere" });
    const later = json<Answer>((await admin.rpc("answer_call", { p_token: link, p_call_id: id })).data!);
    expect(later).toMatchObject({ answered: false, reason: "answered_elsewhere" });
    expect(await status(id)).toMatchObject({ status: "in_progress" });
    expect((await admin.rpc("decline_call", { p_token: link, p_call_id: id })).data).toBe(false);
    expect((await admin.rpc("hang_up_call", { p_token: link, p_call_id: id })).data).toBe(true);
    expect((await admin.rpc("hang_up_call", { p_token: link, p_call_id: id })).data).toBe(false);
    expect(await status(id)).toEqual({ status: "completed", end_reason: "patient_hung_up" });
    await clean();
  });

  it("refuses an answer after 30 seconds, by the database's clock, and records the call as missed", async () => {
    const id = await ring();
    await patch(id, { created_at: ago(31) });
    const reply = json<Answer>((await admin.rpc("answer_call", { p_token: await token(), p_call_id: id })).data!);
    expect(reply).toMatchObject({ answered: false, reason: "ended" });
    expect((await status(id)).status).toBe("missed");
    await clean();
  });

  it("answers near the end of the ring", async () => {
    const id = await ring();
    await patch(id, { created_at: ago(26) });
    expect(json<Answer>((await admin.rpc("answer_call", { p_token: await token(), p_call_id: id })).data!).answered).toBe(true);
    await clean();
  });

  it("declines, and cancels only while ringing", async () => {
    const id = await ring();
    expect((await admin.rpc("decline_call", { p_token: await token(), p_call_id: id })).data).toBe(true);
    expect((await nurse.db.rpc("cancel_call", { p_call_id: id })).data).toBe(false);
    expect((await status(id)).status).toBe("declined");
    const next = await ring();
    expect((await nurse.db.rpc("cancel_call", { p_call_id: next })).data).toBe(true);
    expect((await admin.rpc("answer_call", { p_token: await token(), p_call_id: next })).data).toMatchObject({ answered: false });
    await clean();
  });

  it("a link that was replaced stops working, and cannot be replaced during a call", async () => {
    const before = await token();
    const patientBefore = await admin.from("patients").select("updated_at, ring_channel").eq("id", patientId).single();
    const id = await ring();
    expect((await nurse.db.rpc("replace_link", { p_patient_id: patientId })).error?.message).toBe("nalama:call_in_progress");
    expect(await token()).toBe(before);
    await patch(id, { status: "cancelled" });
    expect((await nurse.db.rpc("replace_link", { p_patient_id: patientId })).error).toBeNull();
    const after = await token();
    expect(after).not.toBe(before);
    expect(after).toHaveLength(before.length);
    expect((await admin.rpc("patient_check", { p_token: before })).data).toEqual({ found: false });
    expect(json<Check>((await admin.rpc("patient_check", { p_token: after })).data!).found).toBe(true);
    const next = await ring();
    expect(json<Answer>((await admin.rpc("answer_call", { p_token: before, p_call_id: next })).data!).answered).toBe(false);
    const patientAfter = await admin.from("patients").select("updated_at, ring_channel").eq("id", patientId).single();
    expect(patientAfter.data).toEqual(patientBefore.data);
    await clean();
  });
});

describe("stale calls closing", () => {
  it("closes each kind, and leaves a live call alone", async () => {
    const stale = await ring();
    await patch(stale, { created_at: ago(31) });
    expect((await one.admin.db.rpc("close_stale_calls")).error).toBeNull();
    expect(await status(stale)).toMatchObject({ status: "missed" });

    const unjoined = await ring();
    await patch(unjoined, { status: "in_progress", answered_at: ago(31) });
    await nurse.db.rpc("close_stale_calls");
    expect((await status(unjoined)).status).toBe("failed");

    const fresh = await ring();
    await patch(fresh, { status: "in_progress", answered_at: ago(20) });
    await nurse.db.rpc("close_stale_calls");
    expect((await status(fresh)).status).toBe("in_progress");

    await patch(fresh, { asha_joined_at: ago(10), answered_at: ago(11 * 60) });
    await nurse.db.rpc("close_stale_calls");
    expect((await status(fresh)).status).toBe("in_progress");

    await patch(fresh, { answered_at: ago(13 * 60) });
    await nurse.db.rpc("close_stale_calls");
    expect(await status(fresh)).toEqual({ status: "failed", end_reason: "time_limit" });
    await clean();
  });

  it("runs before Call now, on the patient's page check and on the staff status", async () => {
    const first = await ring();
    await patch(first, { created_at: ago(40) });
    const next = await one.admin.db.rpc("call_now", { p_patient_id: patientId, p_confirm_hours: true });
    expect(next.error).toBeNull();
    expect((await status(first)).status).toBe("missed");
    await patch(next.data!, { created_at: ago(40) });
    const check = json<Check>((await admin.rpc("patient_check", { p_token: await token() })).data!);
    expect(check).toMatchObject({ found: true, call: null });
    expect((await status(next.data!)).status).toBe("missed");
    const third = await ring();
    await patch(third, { created_at: ago(40) });
    const live = json<Live | null>((await nurse.db.rpc("live_call", { p_patient_id: patientId })).data!);
    expect(live?.call).toMatchObject({ id: third, status: "missed" });
    await clean();
  });
});

describe("the patient's page checks", () => {
  it("is told only the hospital's name and a call, and one plain answer for an unknown link", async () => {
    const unknown = await admin.rpc("patient_check", { p_token: "nothing-like-a-link" });
    expect(unknown.data).toEqual({ found: false });
    const id = await ring();
    const known = json<Check>((await admin.rpc("patient_check", { p_token: await token() })).data!);
    expect(known).toMatchObject({ found: true, hospital: `Test Hospital ${tag}p`, call: { id, status: "ringing" } });
    expect(JSON.stringify(known)).not.toMatch(/Lakshmi|9000000301|Chennai|TKR/);
    await clean();
  });

  it("counts as open while it keeps asking, closed when it says so, and shows that to carers only", async () => {
    const link = await token();
    await admin.rpc("patient_check", { p_token: link });
    expect(json<Live | null>((await nurse.db.rpc("live_call", { p_patient_id: patientId })).data!)?.page_open).toBe(true);
    expect((await nurse.db.from("patient_pages").select("patient_id")).data?.length).toBe(1);
    expect((await other.db.from("patient_pages").select("patient_id")).data).toEqual([]);
    await admin.rpc("patient_check", { p_token: link, p_mode: "closing" });
    expect(json<Live | null>((await nurse.db.rpc("live_call", { p_patient_id: patientId })).data!)?.page_open).toBe(false);
    await admin.rpc("patient_check", { p_token: link, p_mode: "peek" });
    expect(json<Live | null>((await nurse.db.rpc("live_call", { p_patient_id: patientId })).data!)?.page_open).toBe(false);
    await admin.rpc("patient_check", { p_token: link, p_mode: "open" });
    await admin.rpc("patient_check", { p_token: link, p_mode: "peek" });
    expect(json<Live | null>((await nurse.db.rpc("live_call", { p_patient_id: patientId })).data!)?.page_open).toBe(true);
    expect((await admin.rpc("patient_check", { p_token: link, p_mode: "nonsense" })).error?.message).toBe("nalama:bad_mode");
    await admin.rpc("patient_check", { p_token: link, p_mode: "closing" });
    await admin.from("patient_pages").update({ open_until: ago(-100) }).eq("patient_id", patientId);
    expect(json<Live | null>((await nurse.db.rpc("live_call", { p_patient_id: patientId })).data!)?.page_open).toBe(true);
    await admin.from("patient_pages").update({ open_until: ago(1) }).eq("patient_id", patientId);
    expect(json<Live | null>((await nurse.db.rpc("live_call", { p_patient_id: patientId })).data!)?.page_open).toBe(false);
  });
});
