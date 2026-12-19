import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TopicJoin } from "@/lib/topic/join";
import { TopicJoinError } from "@/lib/topic/error";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}j`);
const two = new TestHospital(`${tag}k`);
let nurse: TestPerson;
const ids: Record<string, string> = {};
const admin = () => SupabaseAdmin.client();

const topic = async (name: string, kind: "surgery" | "condition" | "general", fixture = one) =>
  (await admin().from("care_topics").insert({ hospital_id: fixture.hospitalId, kind, name }).select("id").single()).data!.id;
const patient = async (name: string, phone: string, surgery: string, conditions: string[] = []) => {
  const id = (await admin().from("patients").insert({ hospital_id: one.hospitalId, full_name: name, phone, surgery_id: surgery, discharge_date: "2026-12-01" }).select("id").single()).data!.id;
  for (const condition of conditions) await admin().from("patient_conditions").insert({ hospital_id: one.hospitalId, patient_id: id, topic_id: condition });
  return id;
};
const file = async (topicId: string, name: string) => {
  const path = `${one.hospitalId}/hospital/${crypto.randomUUID()}.pdf`;
  await admin().from("documents").insert({ hospital_id: one.hospitalId, topic_id: topicId, file_name: name, storage_path: path, status: "ready", uploaded_by: one.admin.id });
};
const surgeryOf = async (patientId: string) => (await admin().from("patients").select("surgery_id").eq("id", patientId).single()).data!.surgery_id;
const conditionsOf = async (patientId: string) => ((await admin().from("patient_conditions").select("topic_id").eq("patient_id", patientId)).data ?? []).map((row) => row.topic_id).sort();
const exists = async (id: string) => ((await admin().from("care_topics").select("id").eq("id", id)).data ?? []).length === 1;

beforeAll(async () => {
  await one.create();
  await two.create();
  nurse = await one.join("nurse", "nur");
  ids.knee = await topic("Knee replacement", "surgery");
  ids.tkr = await topic("TKR", "surgery");
  ids.hip = await topic("Hip replacement", "surgery");
  ids.diabetes = await topic("Diabetes", "condition");
  ids.sugar = await topic("Sugar", "condition");
  ids.general = (await admin().from("care_topics").select("id").eq("hospital_id", one.hospitalId).eq("kind", "general").single()).data!.id;
  ids.foreign = await topic("Foreign surgery", "surgery", two);
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("joining two names for one surgery", () => {
  it("moves patients and files, remembers the old name, and the next import of it finds the kept one", async () => {
    const a = await patient("Joined One", "9000000061", ids.tkr);
    const b = await patient("Joined Two", "9000000062", ids.tkr);
    await patient("Stays Put", "9000000063", ids.hip);
    await file(ids.tkr, "tkr.pdf");
    await admin().from("topic_aliases").insert({ hospital_id: one.hospitalId, topic_id: ids.tkr, kind: "surgery", alias: "T.K.R" });
    const result = await TopicJoin.join(one.admin.db, ids.knee, ids.tkr);
    expect(result).toEqual({ patients: 2, files: 1 });
    expect(await surgeryOf(a)).toBe(ids.knee);
    expect(await surgeryOf(b)).toBe(ids.knee);
    expect(await exists(ids.tkr)).toBe(false);
    const files = (await admin().from("documents").select("topic_id").eq("hospital_id", one.hospitalId)).data!;
    expect(files.every((row) => row.topic_id === ids.knee)).toBe(true);
    const aliases = ((await admin().from("topic_aliases").select("alias, topic_id").eq("topic_id", ids.knee)).data ?? []).map((row) => row.alias).sort();
    expect(aliases).toEqual(["T.K.R", "TKR"]);
    const imported = await one.admin.db.rpc("import_patients", {
      p_rows: [{ row_no: 1, full_name: "Imported Later", phone: "9000000064", surgery_name: "tkr", discharge_date: "2026-12-02", condition_names: [], plan: [] }],
      p_choices: [],
    });
    expect(imported.error).toBeNull();
    const later = (await admin().from("patients").select("surgery_id").eq("full_name", "Imported Later").single()).data!;
    expect(later.surgery_id).toBe(ids.knee);
  });
});

describe("joining two names for one condition", () => {
  it("leaves a patient who had both with one, and moves the rest", async () => {
    const both = await patient("Has Both", "9000000071", ids.hip, [ids.diabetes, ids.sugar]);
    const only = await patient("Has Sugar", "9000000072", ids.hip, [ids.sugar]);
    const result = await TopicJoin.join(one.admin.db, ids.diabetes, ids.sugar);
    expect(result.patients).toBe(2);
    expect(await conditionsOf(both)).toEqual([ids.diabetes]);
    expect(await conditionsOf(only)).toEqual([ids.diabetes]);
    expect(await exists(ids.sugar)).toBe(false);
  });
});

describe("what can't be joined", () => {
  it("General can't be joined, nor two of different kinds, nor a topic with itself", async () => {
    const other = await topic("Asthma", "condition");
    await expect(TopicJoin.join(one.admin.db, ids.general, ids.hip)).rejects.toBeInstanceOf(TopicJoinError);
    await expect(TopicJoin.join(one.admin.db, ids.hip, ids.general)).rejects.toBeInstanceOf(TopicJoinError);
    await expect(TopicJoin.join(one.admin.db, ids.hip, other)).rejects.toBeInstanceOf(TopicJoinError);
    await expect(TopicJoin.join(one.admin.db, ids.hip, ids.hip)).rejects.toBeInstanceOf(TopicJoinError);
    expect(await exists(ids.hip)).toBe(true);
    expect(await exists(other)).toBe(true);
  });

  it("a nurse can't join names by calling the database directly", async () => {
    const extra = await topic("Extra surgery", "surgery");
    const result = await nurse.db.rpc("join_topics", { p_keep: ids.hip, p_drop: extra });
    expect(result.error?.code).toBe("42501");
    expect(await exists(extra)).toBe(true);
  });

  it("an admin can't join names from another hospital", async () => {
    const result = await two.admin.db.rpc("join_topics", { p_keep: ids.foreign, p_drop: ids.hip });
    expect(result.error).not.toBeNull();
    expect(await exists(ids.hip)).toBe(true);
    await expect(TopicJoin.join(two.admin.db, ids.hip, ids.foreign)).rejects.toBeInstanceOf(TopicJoinError);
    expect(await exists(ids.foreign)).toBe(true);
  });
});

describe("a failure halfway", () => {
  it("changes nothing", async () => {
    const keep = await topic("Keep me", "surgery");
    const lose = await topic("Lose me", "surgery");
    const mover = await patient("Mover", "9000000081", lose);
    await file(lose, "lose.pdf");
    const sql = postgres(process.env.SUPABASE_DB_URL ?? "", { max: 1, prepare: false, onnotice: () => undefined });
    try {
      await sql.unsafe(`create function public.test_block_topic_delete() returns trigger language plpgsql as $$ begin raise exception 'blocked for test'; end $$`);
      await sql.unsafe(`create trigger test_block_topic_delete before delete on public.care_topics for each row when (old.id = '${lose}') execute function public.test_block_topic_delete()`);
      await expect(TopicJoin.join(one.admin.db, keep, lose)).rejects.toThrow();
    } finally {
      await sql.unsafe(`drop trigger if exists test_block_topic_delete on public.care_topics`);
      await sql.unsafe(`drop function if exists public.test_block_topic_delete()`);
      await sql.end();
    }
    expect(await surgeryOf(mover)).toBe(lose);
    expect(await exists(lose)).toBe(true);
    const files = (await admin().from("documents").select("topic_id").eq("file_name", "lose.pdf")).data!;
    expect(files[0].topic_id).toBe(lose);
    const aliases = (await admin().from("topic_aliases").select("id").eq("topic_id", keep)).data ?? [];
    expect(aliases).toHaveLength(0);
  });
});
