import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SessionStaff } from "@/lib/auth/type";
import { DocumentService } from "@/lib/document/document";
import type { UploadTarget } from "@/lib/document/type";
import { GuideConstant } from "@/lib/guide/constant";
import { GuideIndexer, type GuideEmbedder } from "@/lib/guide/indexer";
import { GuideSearch } from "@/lib/guide/search";
import { GuideStore } from "@/lib/guide/store";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { SampleFile } from "@/lib/test/sample";
import { TestHospital } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}g`);
const two = new TestHospital(`${tag}h`);
const ids: Record<string, string> = {};
const vector = (slot: number) => Array.from({ length: GuideConstant.VECTOR_SIZE }, (_, index) => (index === slot ? 1 : 0));
const embedder: GuideEmbedder = { vectors: async (texts) => texts.map(() => vector(1)) };
const down: GuideEmbedder = { vectors: async () => Promise.reject(new TypeError("unexpected")) };
const staffOf = (fixture: TestHospital): SessionStaff => ({ id: fixture.admin.id, hospitalId: fixture.hospitalId, role: "admin", fullName: "Admin", username: fixture.admin.username });
const status = async (id: string) => (await SupabaseAdmin.client().from("documents").select("status, index_attempt").eq("id", id).maybeSingle()).data;
const chunks = async (id: string) => (await SupabaseAdmin.client().from("document_chunks").select("id", { count: "exact", head: true }).eq("document_id", id)).count;

async function add(fixture: TestHospital, target: UploadTarget, topicId: string | null, name: string): Promise<string> {
  const path = await DocumentService.prepare(fixture.admin.db, staffOf(fixture), target, name);
  fixture.files.push(path);
  await fixture.admin.db.storage.from(SupabaseConstant.BUCKET).upload(path, new Blob([new Uint8Array(SampleFile.pdf([SampleFile.ENGLISH, SampleFile.ENGLISH]))], { type: "application/pdf" }), { contentType: "application/pdf" });
  await DocumentService.finish(fixture.admin.db, staffOf(fixture), target, topicId ? { topicId } : null, path, name);
  return (await SupabaseAdmin.client().from("documents").select("id").eq("storage_path", path).single()).data!.id;
}

beforeAll(async () => {
  await one.create();
  await two.create();
  for (const [key, fixture, kind, name] of [["knee", one, "surgery", "Knee replacement"], ["hip", one, "surgery", "Hip replacement"], ["diabetes", one, "condition", "Diabetes"], ["otherKnee", two, "surgery", "Knee replacement"]] as const) {
    ids[key] = (await fixture.admin.db.from("care_topics").insert({ hospital_id: fixture.hospitalId, kind, name }).select("id").single()).data!.id;
  }
  ids.patient = (await one.admin.db.from("patients").insert({ hospital_id: one.hospitalId, full_name: "Guide Patient", phone: "9000000071", surgery_id: ids.knee, discharge_date: "2026-12-01" }).select("id").single()).data!.id;
  ids.kneeFile = await add(one, { kind: "hospital" }, ids.knee, "knee.pdf");
  ids.hipFile = await add(one, { kind: "hospital" }, ids.hip, "hip.pdf");
  ids.otherFile = await add(two, { kind: "hospital" }, ids.otherKnee, "other.pdf");
  ids.ownFile = await add(one, { kind: "patient", patientId: ids.patient }, null, "discharge.pdf");
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("guide passages in the database", () => {
  it("keeps a hospital file processing until every passage is saved, then ready", async () => {
    expect(await status(ids.kneeFile)).toMatchObject({ status: "processing", index_attempt: 0 });
    expect(await GuideIndexer.run(ids.kneeFile, GuideStore.admin(), embedder)).toBe("ready");
    expect(await status(ids.kneeFile)).toMatchObject({ status: "ready", index_attempt: 1 });
    expect(await chunks(ids.kneeFile)).toBe(2);
    expect(await GuideIndexer.run(ids.kneeFile, GuideStore.admin(), embedder)).toBe("ready");
    expect(await chunks(ids.kneeFile)).toBe(2);
    for (const id of [ids.hipFile, ids.otherFile]) expect(await GuideIndexer.run(id, GuideStore.admin(), embedder)).toBe("ready");
  });

  it("never cuts a patient's own file", async () => {
    expect(await status(ids.ownFile)).toMatchObject({ status: "ready" });
    expect(await GuideIndexer.run(ids.ownFile, GuideStore.admin(), embedder)).toBe("refused");
    expect(await GuideStore.admin().save(ids.ownFile, 0, [{ page: 1, content: "text", embedding: vector(1) }])).toBe(false);
    expect(await chunks(ids.ownFile)).toBe(0);
  });

  it("leaves a crashed try recoverable only after it is stale, and a failed one at once", async () => {
    const store = GuideStore.admin();
    await expect(GuideIndexer.run(ids.hipFile, store, down)).rejects.toBeInstanceOf(TypeError);
    expect(await status(ids.hipFile)).toMatchObject({ status: "processing" });
    expect(await GuideIndexer.run(ids.hipFile, store, embedder)).toBe("refused");
    const claim = await store.claim(ids.hipFile);
    expect(claim.status).toBe("refused");
    const attempt = (await status(ids.hipFile))!.index_attempt;
    expect(await store.save(ids.hipFile, attempt - 1, [{ page: 1, content: "old try", embedding: vector(1) }])).toBe(false);
    expect(await store.fail(ids.hipFile, attempt, "EmbedError")).toBe(true);
    expect(await GuideIndexer.run(ids.hipFile, store, embedder)).toBe("ready");
  });

  it("saves nothing for a file that was removed meanwhile", async () => {
    expect(await GuideStore.admin().save(crypto.randomUUID(), 1, [{ page: 1, content: "text", embedding: vector(1) }])).toBe(false);
  });

  it("never returns another hospital's or another surgery's passages", async () => {
    const store = GuideStore.admin();
    const own = await store.search(one.hospitalId, [ids.knee], vector(1), 20);
    expect(own.map((row) => row.documentId)).toEqual([ids.kneeFile, ids.kneeFile]);
    expect(await store.search(one.hospitalId, [ids.otherKnee], vector(1), 20)).toEqual([]);
    expect(await store.search(two.hospitalId, [ids.knee, ids.hip], vector(1), 20)).toEqual([]);
    expect(await store.search(one.hospitalId, [], vector(1), 20)).toEqual([]);
    const files = await DocumentService.hospitalFiles(one.admin.db);
    const found = await GuideSearch.find({ hospitalId: one.hospitalId, surgery: { id: ids.knee, name: "Knee replacement" }, conditions: [{ id: ids.diabetes, name: "Diabetes" }], general: null, files, day: 2, problems: [] }, store, embedder);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((row) => row.documentId === ids.kneeFile)).toBe(true);
  });

  it("lets only the server search, save or read passages", async () => {
    for (const db of [one.admin.db, two.admin.db, TestHospital.anonClient()]) {
      expect((await db.rpc("search_guide_passages", { p_hospital_id: one.hospitalId, p_topic_ids: [ids.knee], p_embedding: JSON.stringify(vector(1)), p_count: 5 })).error).not.toBeNull();
      expect((await db.rpc("claim_guide_index", { p_document_id: ids.kneeFile })).error).not.toBeNull();
      expect((await db.rpc("save_guide_passages", { p_document_id: ids.kneeFile, p_attempt: 1, p_passages: [] })).error).not.toBeNull();
      expect((await db.rpc("fail_guide_index", { p_document_id: ids.kneeFile, p_attempt: 1, p_error: "x" })).error).not.toBeNull();
      expect((await db.from("document_chunks").select("id").eq("hospital_id", one.hospitalId)).data ?? []).toEqual([]);
    }
    expect(await status(ids.kneeFile)).toMatchObject({ status: "ready" });
  });
});
