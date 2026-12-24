import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InviteInvalidError } from "@/lib/auth/error";
import { InviteService } from "@/lib/invite/invite";
import { InviteUtil } from "@/lib/invite/util";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { ScheduleUtil } from "@/lib/schedule/util";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const callTime = (days: number): string => {
  const date = ScheduleUtil.local(new Date(Date.now() + days * 86400000)).date;
  return ScheduleUtil.instant(date, "11:00").toISOString();
};
const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}a`);
const two = new TestHospital(`${tag}b`);
let doctor: TestPerson;
let nurse: TestPerson;
let outsider: TestPerson;
let surgeryId = "";
let ownPatientId = "";
let otherPatientId = "";

beforeAll(async () => {
  await one.create();
  await two.create();
  doctor = await one.join("doctor", "doc");
  nurse = await one.join("nurse", "nur");
  const topic = await one.admin.db
    .from("care_topics")
    .insert({ hospital_id: one.hospitalId, kind: "surgery", name: "Knee replacement" })
    .select("id")
    .single();
  const own = await one.admin.db
    .from("patients")
    .insert({
      hospital_id: one.hospitalId,
      full_name: "Own Patient",
      phone: "9000000001",
      surgery_id: topic.data!.id,
      discharge_date: "2026-12-01",
      doctor_id: doctor.id,
      nurse_id: nurse.id,
    })
    .select("id")
    .single();
  const other = await one.admin.db
    .from("patients")
    .insert({
      hospital_id: one.hospitalId,
      full_name: "Other Patient",
      phone: "9000000002",
      surgery_id: topic.data!.id,
      discharge_date: "2026-12-01",
    })
    .select("id")
    .single();
  surgeryId = topic.data!.id;
  outsider = await one.join("nurse", "out");
  ownPatientId = own.data!.id;
  otherPatientId = other.data!.id;
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("two hospitals stay apart", () => {
  it("an admin sees only their own hospital", async () => {
    const { data } = await two.admin.db.from("hospitals").select("id");
    expect(data?.map((row) => row.id)).toEqual([two.hospitalId]);
  });

  it("the other hospital's patients and staff are invisible", async () => {
    const patients = await two.admin.db.from("patients").select("id");
    const staff = await two.admin.db.from("staff").select("id").eq("hospital_id", one.hospitalId);
    expect(patients.data).toEqual([]);
    expect(staff.data).toEqual([]);
  });

  it("a row cannot be written into the other hospital", async () => {
    const topic = await two.admin.db
      .from("care_topics")
      .insert({ hospital_id: one.hospitalId, kind: "surgery", name: "Sneaky" })
      .select("id");
    expect(topic.error?.code).toBe("42501");
  });

  it("a row cannot link to the other hospital's staff, even for the service role", async () => {
    const admin = SupabaseAdmin.client();
    const topic = await admin.from("care_topics").select("id").eq("hospital_id", two.hospitalId).single();
    const result = await admin.from("patients").insert({
      hospital_id: two.hospitalId,
      full_name: "Cross Linked",
      phone: "9000000003",
      surgery_id: topic.data!.id,
      discharge_date: "2026-12-01",
      doctor_id: doctor.id,
    });
    expect(result.error?.code).toBe("23503");
  });

  it("the other hospital cannot change settings", async () => {
    const { data } = await two.admin.db.from("hospitals").update({ city: "Elsewhere" }).eq("id", one.hospitalId).select("id");
    expect(data).toEqual([]);
    const check = await one.admin.db.from("hospitals").select("city").single();
    expect(check.data?.city).toBe("Chennai");
  });
});

describe("roles", () => {
  it("a nurse cannot add a patient, invite staff or change settings", async () => {
    const topic = await nurse.db.from("care_topics").select("id").eq("kind", "surgery").single();
    const patient = await nurse.db.from("patients").insert({
      hospital_id: one.hospitalId,
      full_name: "By Nurse",
      phone: "9000000004",
      surgery_id: topic.data!.id,
      discharge_date: "2026-12-01",
    });
    expect(patient.error?.code).toBe("42501");
    const invite = await nurse.db.from("invites").insert({
      hospital_id: one.hospitalId,
      purpose: "join",
      role: "doctor",
      full_name: "x",
      token_hash: "x",
      created_by: nurse.id,
      expires_at: new Date().toISOString(),
    });
    expect(invite.error?.code).toBe("42501");
    const settings = await nurse.db.from("hospitals").update({ city: "Nurse Town" }).eq("id", one.hospitalId).select("id");
    expect(settings.data).toEqual([]);
  });

  it("a nurse edits only patients they are attached to", async () => {
    const own = await nurse.db.from("patients").update({ age: 61 }).eq("id", ownPatientId).select("id");
    expect(own.data?.length).toBe(1);
    const other = await nurse.db.from("patients").update({ age: 61 }).eq("id", otherPatientId).select("id");
    expect(other.data).toEqual([]);
    const list = await nurse.db.from("patients").select("id");
    expect(list.data?.length).toBe(2);
  });

  it("invite token hashes cannot be read from the browser", async () => {
    const hashes = await one.admin.db.from("invites").select("token_hash");
    expect(hashes.error?.code).toBe("42501");
    const safe = await one.admin.db.from("invites").select("id, role, expires_at");
    expect(safe.error).toBeNull();
  });

  it("transcripts go to the admin and the patient's own carers, timings to the admin only", async () => {
    const admin = SupabaseAdmin.client();
    for (const patientId of [ownPatientId, otherPatientId]) {
      const call = await admin
        .from("calls")
        .insert({ hospital_id: one.hospitalId, patient_id: patientId, trigger: "schedule", scheduled_at: new Date().toISOString() })
        .select("id")
        .single();
      const turn = await admin
        .from("transcript_turns")
        .insert({ hospital_id: one.hospitalId, call_id: call.data!.id, position: 1, speaker: "asha", text: "Vanakkam" })
        .select("id")
        .single();
      await admin.from("reply_timings").insert({ hospital_id: one.hospitalId, call_id: call.data!.id, turn_id: turn.data!.id, total_ms: 900 });
    }
    const doctorTurns = await doctor.db.from("transcript_turns").select("id");
    expect(doctorTurns.data?.length).toBe(1);
    const doctorTimings = await doctor.db.from("reply_timings").select("id");
    expect(doctorTimings.data).toEqual([]);
    const adminTimings = await one.admin.db.from("reply_timings").select("id");
    expect(adminTimings.data?.length).toBe(2);
    const otherAdminTurns = await two.admin.db.from("transcript_turns").select("id");
    expect(otherAdminTurns.data).toEqual([]);
  });
});

describe("files", () => {
  const bucket = SupabaseConstant.BUCKET;

  it("a hospital file is readable by its own staff and nobody else", async () => {
    const path = `${one.hospitalId}/hospital/test-${tag}/note.txt`;
    one.files.push(path);
    const upload = await one.admin.db.storage.from(bucket).upload(path, new Blob(["hello"], { type: "text/plain" }));
    expect(upload.error).toBeNull();
    const mine = await nurse.db.storage.from(bucket).download(path);
    expect(mine.error).toBeNull();
    const theirs = await two.admin.db.storage.from(bucket).download(path);
    expect(theirs.error).not.toBeNull();
    const listing = await two.admin.db.storage.from(bucket).list(`${one.hospitalId}/hospital`);
    expect(listing.data ?? []).toEqual([]);
  });

  it("nobody can upload into another hospital's folder, and only the admin into hospital files", async () => {
    const path = `${one.hospitalId}/hospital/test-${tag}/intruder.txt`;
    const cross = await two.admin.db.storage.from(bucket).upload(path, new Blob(["x"], { type: "text/plain" }));
    expect(cross.error).not.toBeNull();
    const byNurse = await nurse.db.storage.from(bucket).upload(path, new Blob(["x"], { type: "text/plain" }));
    expect(byNurse.error).not.toBeNull();
  });

  it("a carer can add a file for their own patient but not another", async () => {
    const own = `${one.hospitalId}/patients/${ownPatientId}/test-${tag}/scan.txt`;
    const other = `${one.hospitalId}/patients/${otherPatientId}/test-${tag}/scan.txt`;
    one.files.push(own, other);
    const allowed = await nurse.db.storage.from(bucket).upload(own, new Blob(["x"], { type: "text/plain" }));
    expect(allowed.error).toBeNull();
    const refused = await nurse.db.storage.from(bucket).upload(other, new Blob(["x"], { type: "text/plain" }));
    expect(refused.error).not.toBeNull();
  });

  it("only the admin and the patient's own doctor and nurse can list, open or link to a patient's file", async () => {
    const folder = `${one.hospitalId}/patients/${ownPatientId}/private-${tag}`;
    const path = `${folder}/discharge.txt`;
    one.files.push(path);
    const upload = await nurse.db.storage.from(bucket).upload(path, new Blob(["private"], { type: "text/plain" }));
    expect(upload.error).toBeNull();
    for (const carer of [one.admin, doctor, nurse]) {
      expect((await carer.db.storage.from(bucket).download(path)).error).toBeNull();
      expect((await carer.db.storage.from(bucket).createSignedUrl(path, 60)).error).toBeNull();
      expect((await carer.db.storage.from(bucket).list(folder)).data).toHaveLength(1);
    }
    for (const stranger of [outsider, two.admin]) {
      expect((await stranger.db.storage.from(bucket).download(path)).error).not.toBeNull();
      expect((await stranger.db.storage.from(bucket).createSignedUrl(path, 60)).error).not.toBeNull();
      expect((await stranger.db.storage.from(bucket).list(folder)).data ?? []).toEqual([]);
    }
  });

  it("the same people see a patient's document and its text, while a hospital document is open to all its staff", async () => {
    const admin = SupabaseAdmin.client();
    const shared = { hospital_id: one.hospitalId, status: "ready", uploaded_by: one.admin.id };
    const made = await admin
      .from("documents")
      .insert([
        { ...shared, patient_id: ownPatientId, topic_id: null, file_name: "patient.pdf", storage_path: `test-${tag}/patient` },
        { ...shared, patient_id: null, topic_id: surgeryId, file_name: "hospital.pdf", storage_path: `test-${tag}/hospital` },
      ])
      .select("id, file_name");
    expect(made.error).toBeNull();
    const embedding = JSON.stringify(Array.from({ length: 384 }, () => 0.1));
    const pieces = await admin.from("document_chunks").insert(made.data!.map((row) => ({ hospital_id: one.hospitalId, document_id: row.id, content: row.file_name, embedding })));
    expect(pieces.error).toBeNull();
    const names = async (person: TestPerson) => ((await person.db.from("documents").select("file_name").order("file_name")).data ?? []).map((row) => row.file_name);
    const texts = async (person: TestPerson) => ((await person.db.from("document_chunks").select("content").order("content")).data ?? []).map((row) => row.content);
    for (const carer of [one.admin, doctor, nurse]) {
      expect(await names(carer)).toEqual(["hospital.pdf", "patient.pdf"]);
      expect(await texts(carer)).toEqual(["hospital.pdf", "patient.pdf"]);
    }
    expect(await names(outsider)).toEqual(["hospital.pdf"]);
    expect(await texts(outsider)).toEqual(["hospital.pdf"]);
    expect(await names(two.admin)).toEqual([]);
    expect(await texts(two.admin)).toEqual([]);
  });
});

describe("invites", () => {
  const session = () => ({ id: one.admin.id, hospitalId: one.hospitalId, role: "admin" as const, fullName: "Admin", username: one.admin.username });

  it("one link opened twice at once makes exactly one account", async () => {
    const link = await InviteService.createJoin(session(), one.admin.db, "nurse", "Race Nurse");
    const token = link.split("/").pop() ?? "";
    const results = await Promise.allSettled([
      InviteService.acceptJoin(token, `t_${tag}_race1`, "pw-race-one"),
      InviteService.acceptJoin(token, `t_${tag}_race2`, "pw-race-two"),
    ]);
    const won = results.filter((result) => result.status === "fulfilled");
    const lost = results.filter((result) => result.status === "rejected");
    expect(won.length).toBe(1);
    expect(lost.length).toBe(1);
    expect((lost[0] as PromiseRejectedResult).reason).toBeInstanceOf(InviteInvalidError);
    const winner = won[0] as PromiseFulfilledResult<string>;
    one.people.push({ id: winner.value, username: "", password: "", db: one.admin.db });
    await expect(InviteService.acceptJoin(token, `t_${tag}_race3`, "pw-race-three")).rejects.toBeInstanceOf(InviteInvalidError);
  });

  it("an expired link is refused", async () => {
    const token = InviteUtil.token();
    const admin = SupabaseAdmin.client();
    await admin.from("invites").insert({
      hospital_id: one.hospitalId,
      purpose: "join",
      role: "doctor",
      full_name: "Late Doctor",
      token_hash: await InviteUtil.hash(token),
      created_by: one.admin.id,
      expires_at: new Date(Date.now() - 1000).toISOString(),
    });
    await expect(InviteService.acceptJoin(token, `t_${tag}_late`, "pw-late-one")).rejects.toBeInstanceOf(InviteInvalidError);
  });

  it("a switched-off nurse loses access straight away", async () => {
    const victim = await one.join("nurse", "gone");
    const before = await victim.db.from("patients").select("id");
    expect(before.data?.length).toBe(2);
    await InviteService.deactivate(session(), one.admin.db, victim.id);
    const after = await victim.db.from("patients").select("id");
    expect(after.data).toEqual([]);
    const refresh = await victim.db.auth.refreshSession();
    expect(refresh.error).not.toBeNull();
  });
});

describe("call results", () => {
  let doneCallId = "";
  let scheduledCallId = "";

  beforeAll(async () => {
    const admin = SupabaseAdmin.client();
    const done = await admin
      .from("calls")
      .insert({ hospital_id: one.hospitalId, patient_id: ownPatientId, trigger: "schedule", scheduled_at: new Date().toISOString(), status: "completed", review_level: "red", level_reason: "bleeding", summary: "Patient reports bleeding" })
      .select("id")
      .single();
    doneCallId = done.data!.id;
    await admin.from("alerts").insert({ hospital_id: one.hospitalId, call_id: doneCallId, level: "red" });
    const upcoming = await admin
      .from("calls")
      .insert({ hospital_id: one.hospitalId, patient_id: ownPatientId, trigger: "schedule", scheduled_at: new Date(Date.now() + 86400000).toISOString() })
      .select("id")
      .single();
    scheduledCallId = upcoming.data!.id;
  });

  it("staff who are not the patient's carers see only scheduled and cancelled calls", async () => {
    const seen = await outsider.db.from("calls").select("id, status, level, summary");
    expect(seen.data?.every((row) => row.status === "scheduled" || row.status === "cancelled")).toBe(true);
    expect(seen.data?.some((row) => row.id === doneCallId)).toBe(false);
    expect(seen.data?.some((row) => row.id === scheduledCallId)).toBe(true);
    const asNurse = await nurse.db.from("calls").select("id, level, summary").eq("id", doneCallId);
    expect(asNurse.data?.[0]?.level).toBe("red");
    const asAdmin = await one.admin.db.from("calls").select("id").eq("id", doneCallId);
    expect(asAdmin.data?.length).toBe(1);
  });

  it("the same carers-only rule applies to alerts", async () => {
    const hidden = await outsider.db.from("alerts").select("id");
    expect(hidden.data).toEqual([]);
    const shown = await doctor.db.from("alerts").select("id");
    expect(shown.data?.length).toBe(1);
  });

  it("nobody can set or change a result through their own login", async () => {
    const level = await nurse.db.from("calls").update({ level: "green" }).eq("id", scheduledCallId).select("id");
    expect(level.error?.code).toBe("42501");
    const summary = await one.admin.db.from("calls").update({ summary: "edited" }).eq("id", doneCallId).select("id");
    expect(summary.error?.code).toBe("42501");
    const finish = await nurse.db.from("calls").update({ status: "completed" }).eq("id", scheduledCallId).select("id");
    expect(finish.data ?? []).toEqual([]);
    const rung = await nurse.db.from("calls").update({ scheduled_at: callTime(4) }).eq("id", doneCallId).select("id");
    expect(rung.data ?? []).toEqual([]);
    const forged = await nurse.db
      .from("calls")
      .insert({ hospital_id: one.hospitalId, patient_id: ownPatientId, trigger: "schedule", scheduled_at: callTime(4), status: "completed" });
    expect(forged.error?.code).toBe("42501");
    const callNow = await nurse.db
      .from("calls")
      .insert({ hospital_id: one.hospitalId, patient_id: ownPatientId, trigger: "call_now", scheduled_at: callTime(4) });
    expect(callNow.error?.code).toBe("42501");
  });

  it("a carer can schedule, move and cancel, and the trail says who", async () => {
    const admin = SupabaseAdmin.client();
    const made = await nurse.db
      .from("calls")
      .insert({ hospital_id: one.hospitalId, patient_id: ownPatientId, trigger: "schedule", scheduled_at: callTime(2) })
      .select("id")
      .single();
    expect(made.error).toBeNull();
    const id = made.data!.id;
    const fresh = await admin.from("calls").select("created_by, changed_by, changed_at").eq("id", id).single();
    expect(fresh.data).toEqual({ created_by: nurse.id, changed_by: null, changed_at: null });
    const moved = await doctor.db.from("calls").update({ scheduled_at: callTime(3) }).eq("id", id).select("id");
    expect(moved.data?.length).toBe(1);
    const cancelled = await doctor.db.from("calls").update({ status: "cancelled" }).eq("id", id).select("id");
    expect(cancelled.data?.length).toBe(1);
    const trail = await admin.from("calls").select("created_by, changed_by, changed_at, status").eq("id", id).single();
    expect(trail.data?.created_by).toBe(nurse.id);
    expect(trail.data?.changed_by).toBe(doctor.id);
    expect(trail.data?.changed_at).not.toBeNull();
    expect(trail.data?.status).toBe("cancelled");
    const nalama = await admin.from("calls").select("created_by, changed_by").eq("id", scheduledCallId).single();
    expect(nalama.data).toEqual({ created_by: null, changed_by: null });
  });
});

describe("links must point at the right kind", () => {
  const base = () => ({ hospital_id: one.hospitalId, full_name: "Kind Test", phone: "9000000077", discharge_date: "2026-12-01" });

  it("a surgery link needs a surgery, a doctor link a doctor and a nurse link a nurse", async () => {
    const admin = SupabaseAdmin.client();
    const condition = await admin.from("care_topics").insert({ hospital_id: one.hospitalId, kind: "condition", name: "Knee replacement" }).select("id").single();
    expect(condition.error).toBeNull();
    const wrongSurgery = await admin.from("patients").insert({ ...base(), surgery_id: condition.data!.id });
    expect(wrongSurgery.error?.code).toBe("23503");
    const wrongDoctor = await admin.from("patients").insert({ ...base(), surgery_id: surgeryId, doctor_id: nurse.id });
    expect(wrongDoctor.error?.code).toBe("23503");
    const wrongNurse = await admin.from("patients").insert({ ...base(), surgery_id: surgeryId, nurse_id: doctor.id });
    expect(wrongNurse.error?.code).toBe("23503");
    const surgeryAsCondition = await admin.from("patient_conditions").insert({ hospital_id: one.hospitalId, patient_id: ownPatientId, topic_id: surgeryId });
    expect(surgeryAsCondition.error?.code).toBe("23503");
    const fine = await admin.from("patient_conditions").insert({ hospital_id: one.hospitalId, patient_id: ownPatientId, topic_id: condition.data!.id });
    expect(fine.error).toBeNull();
    const alias = await admin.from("topic_aliases").insert({ hospital_id: one.hospitalId, topic_id: condition.data!.id, kind: "surgery", alias: "KR" });
    expect(alias.error?.code).toBe("23503");
  });

  it("a surgery and a condition can share a name, but not two of one kind", async () => {
    const admin = SupabaseAdmin.client();
    const twice = await admin.from("care_topics").insert({ hospital_id: one.hospitalId, kind: "surgery", name: "KNEE REPLACEMENT" });
    expect(twice.error?.code).toBe("23505");
  });
});

describe("private columns", () => {
  it("the browser cannot read a patient's link token or a staff member's recovery email", async () => {
    for (const person of [one.admin, nurse]) {
      const token = await person.db.from("patients").select("link_token");
      expect(token.error?.code).toBe("42501");
      const email = await person.db.from("staff").select("recovery_email");
      expect(email.error?.code).toBe("42501");
    }
    const ok = await nurse.db.from("patients").select("id, full_name, updated_at");
    expect(ok.error).toBeNull();
    const admin = SupabaseAdmin.client();
    const server = await admin.from("patients").select("link_token").limit(1);
    expect(server.error).toBeNull();
  });
});
