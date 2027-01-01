import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { DocumentRefusedError } from "@/lib/document/error";
import { DocumentService } from "@/lib/document/document";
import { DocumentSelection } from "@/lib/document/selection";
import type { DocumentItem } from "@/lib/document/type";
import { StorageError } from "@/lib/supabase/error";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { SampleFile } from "@/lib/test/sample";
import { TestHospital, type TestPerson } from "@/lib/test/fixture";

const tag = Math.random().toString(36).slice(2, 8);
const one = new TestHospital(`${tag}d`);
const two = new TestHospital(`${tag}e`);
let nurse: TestPerson;
let stranger: TestPerson;
let outsider: TestPerson;
let ownPatient = "";
let otherPatient = "";
let kneeId = "";

const staffOf = (fixture: TestHospital, person: TestPerson, role: SessionStaff["role"]): SessionStaff => ({ id: person.id, hospitalId: fixture.hospitalId, role, fullName: person.username, username: person.username });
const bucket = SupabaseConstant.BUCKET;
const upload = async (fixture: TestHospital, person: TestPerson, path: string, bytes: Uint8Array) => {
  fixture.files.push(path);
  return person.db.storage.from(bucket).upload(path, new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), { contentType: "application/pdf", upsert: false });
};
const admin = () => staffOf(one, one.admin, "admin");
const good = () => SampleFile.pdf([SampleFile.ENGLISH]);
const rows = async (hospitalId: string) => (await SupabaseAdmin.client().from("documents").select("id, topic_id, patient_id, status, storage_path, file_name").eq("hospital_id", hospitalId)).data ?? [];
const exists = async (path: string) => !(await SupabaseAdmin.client().storage.from(bucket).download(path)).error;

beforeAll(async () => {
  await one.create();
  await two.create();
  nurse = await one.join("nurse", "nur");
  stranger = await one.join("nurse", "str");
  outsider = await two.join("nurse", "out");
  const topic = await one.admin.db.from("care_topics").insert({ hospital_id: one.hospitalId, kind: "surgery", name: "Knee replacement" }).select("id").single();
  kneeId = topic.data!.id;
  const make = async (name: string, phone: string, nurseId: string | null) =>
    (await one.admin.db.from("patients").insert({ hospital_id: one.hospitalId, full_name: name, phone, surgery_id: kneeId, discharge_date: "2026-12-01", nurse_id: nurseId }).select("id").single()).data!.id;
  ownPatient = await make("Own Patient", "9000000041", nurse.id);
  otherPatient = await make("Other Patient", "9000000042", null);
});

afterAll(async () => {
  await one.destroy();
  await two.destroy();
});

describe("adding a hospital file", () => {
  it("saves a checked file as ready, adds a named new topic only after it passes, and keeps no text", async () => {
    const path = await DocumentService.prepare(one.admin.db, admin(), { kind: "hospital" }, "ஒரு file.pdf");
    expect(path).toMatch(new RegExp(`^${one.hospitalId}/hospital/[0-9a-f-]{36}\\.pdf$`));
    expect((await upload(one, one.admin, path, good())).error).toBeNull();
    await DocumentService.finish(one.admin.db, admin(), { kind: "hospital" }, { newKind: "condition", newName: "Diabetes" }, path, "ஒரு file.pdf");
    const saved = (await rows(one.hospitalId)).find((row) => row.storage_path === path);
    expect(saved).toMatchObject({ status: "processing", patient_id: null, file_name: "ஒரு file.pdf" });
    const topic = await SupabaseAdmin.client().from("care_topics").select("kind, name").eq("id", saved!.topic_id!).single();
    expect(topic.data).toEqual({ kind: "condition", name: "Diabetes" });
    const chunks = await SupabaseAdmin.client().from("document_chunks").select("id", { count: "exact", head: true }).eq("hospital_id", one.hospitalId);
    expect(chunks.count).toBe(0);
  });

  it("gives a short private link that works, and one more file for the same topic is allowed", async () => {
    const [first] = await rows(one.hospitalId);
    const url = await DocumentService.link(one.admin.db, first.id);
    expect((await fetch(url)).status).toBe(200);
    const path = await DocumentService.prepare(one.admin.db, admin(), { kind: "hospital" }, "second.pdf");
    await upload(one, one.admin, path, good());
    await DocumentService.finish(one.admin.db, admin(), { kind: "hospital" }, { topicId: first.topic_id! }, path, "second.pdf");
    expect((await rows(one.hospitalId)).filter((row) => row.topic_id === first.topic_id)).toHaveLength(2);
  });

  it("refuses a bad file, removes it from storage, and adds no row and no new topic", async () => {
    const before = (await rows(one.hospitalId)).length;
    const path = await DocumentService.prepare(one.admin.db, admin(), { kind: "hospital" }, "photo.pdf");
    await upload(one, one.admin, path, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]));
    await expect(DocumentService.finish(one.admin.db, admin(), { kind: "hospital" }, { newKind: "surgery", newName: "Ghost surgery" }, path, "photo.pdf")).rejects.toBeInstanceOf(DocumentRefusedError);
    expect(await exists(path)).toBe(false);
    expect((await rows(one.hospitalId)).length).toBe(before);
    const ghost = await SupabaseAdmin.client().from("care_topics").select("id").eq("hospital_id", one.hospitalId).eq("name", "Ghost surgery");
    expect(ghost.data).toEqual([]);
  });

  it("does not trust a path from the browser", async () => {
    const own = await DocumentService.prepare(one.admin.db, admin(), { kind: "hospital" }, "a.pdf");
    await upload(one, one.admin, own, good());
    await expect(DocumentService.finish(one.admin.db, admin(), { kind: "patient", patientId: ownPatient }, null, own, "a.pdf")).rejects.toThrow(/wasn't started properly/);
    const foreign = `${two.hospitalId}/hospital/${crypto.randomUUID()}.pdf`;
    await expect(DocumentService.finish(one.admin.db, admin(), { kind: "hospital" }, { topicId: kneeId }, foreign, "a.pdf")).rejects.toThrow(/wasn't started properly/);
    await expect(DocumentService.finish(one.admin.db, admin(), { kind: "hospital" }, { topicId: kneeId }, `${one.hospitalId}/hospital/../x.pdf`, "a.pdf")).rejects.toThrow(/wasn't started properly/);
    await expect(DocumentService.prepare(one.admin.db, admin(), { kind: "hospital" }, "virus.exe")).rejects.toThrow(/Only PDF and Word/);
    await one.admin.db.storage.from(bucket).remove([own]);
  });
});

describe("finishing an upload twice", () => {
  it("returns success the second time, adds no second row and never deletes the saved file", async () => {
    const target = { kind: "hospital" } as const;
    const path = await DocumentService.prepare(one.admin.db, admin(), target, "twice.pdf");
    await upload(one, one.admin, path, good());
    await DocumentService.finish(one.admin.db, admin(), target, { topicId: kneeId }, path, "twice.pdf");
    await DocumentService.finish(one.admin.db, admin(), target, { topicId: kneeId }, path, "twice.pdf");
    expect((await rows(one.hospitalId)).filter((row) => row.storage_path === path)).toHaveLength(1);
    expect(await exists(path)).toBe(true);
  });

  it("refuses someone else claiming a saved path, and still keeps the file", async () => {
    const target = { kind: "patient", patientId: ownPatient } as const;
    const path = await DocumentService.prepare(nurse.db, staffOf(one, nurse, "nurse"), target, "mine.pdf");
    await upload(one, nurse, path, good());
    await DocumentService.finish(nurse.db, staffOf(one, nurse, "nurse"), target, null, path, "mine.pdf");
    await expect(DocumentService.finish(one.admin.db, admin(), target, null, path, "mine.pdf")).rejects.toBeInstanceOf(DocumentRefusedError);
    expect(await exists(path)).toBe(true);
  });
});

describe("odd input from the browser", () => {
  it("accepts only surgery or condition for a new name, and never makes a second General", async () => {
    const path = await DocumentService.prepare(one.admin.db, admin(), { kind: "hospital" }, "g.pdf");
    await upload(one, one.admin, path, good());
    const bad = { newKind: "general", newName: "General" } as unknown as { newKind: "surgery"; newName: string };
    await expect(DocumentService.finish(one.admin.db, admin(), { kind: "hospital" }, bad, path, "g.pdf")).rejects.toBeInstanceOf(DocumentRefusedError);
    const generals = await SupabaseAdmin.client().from("care_topics").select("id").eq("hospital_id", one.hospitalId).eq("kind", "general");
    expect(generals.data).toHaveLength(1);
    expect(await exists(path)).toBe(false);
  });

  it("gives a normal message, not a database error, for a malformed topic or file id", async () => {
    const path = await DocumentService.prepare(one.admin.db, admin(), { kind: "hospital" }, "h.pdf");
    await upload(one, one.admin, path, good());
    await expect(DocumentService.finish(one.admin.db, admin(), { kind: "hospital" }, { topicId: "not-a-uuid" }, path, "h.pdf")).rejects.toBeInstanceOf(DocumentRefusedError);
    await expect(DocumentService.remove(one.admin.db, admin(), "nonsense")).rejects.toBeInstanceOf(DocumentRefusedError);
    await expect(DocumentService.link(one.admin.db, "nonsense")).rejects.toBeInstanceOf(DocumentRefusedError);
  });
});

describe("an upload by someone who was detached meanwhile", () => {
  it("is refused and the stored file is cleaned up, only inside the folder they were given", async () => {
    const target = { kind: "patient", patientId: ownPatient } as const;
    const person = staffOf(one, nurse, "nurse");
    const path = await DocumentService.prepare(nurse.db, person, target, "late.pdf");
    await upload(one, nurse, path, good());
    await one.admin.db.from("patients").update({ nurse_id: null }).eq("id", ownPatient);
    await expect(DocumentService.finish(nurse.db, person, target, null, path, "late.pdf")).rejects.toBeInstanceOf(NotAllowedError);
    expect(await exists(path)).toBe(false);
    await one.admin.db.from("patients").update({ nurse_id: nurse.id }).eq("id", ownPatient);
    const elsewhere = `${one.hospitalId}/patients/${otherPatient}/${crypto.randomUUID()}.pdf`;
    await SupabaseAdmin.client().storage.from(bucket).upload(elsewhere, new Blob([good() as BlobPart], { type: "application/pdf" }));
    one.files.push(elsewhere);
    await expect(DocumentService.finish(nurse.db, person, target, null, elsewhere, "x.pdf")).rejects.toThrow(/wasn't started properly/);
    expect(await exists(elsewhere)).toBe(true);
  });
});

describe("cleaning up after a refused finish", () => {
  it("leaves the file alone when the lookup of saved rows fails", async () => {
    const path = `${one.hospitalId}/hospital/${crypto.randomUUID()}.pdf`;
    await upload(one, one.admin, path, good());
    const real = SupabaseAdmin.client();
    const broken = Object.create(real);
    broken.from = (table: string) => table === "documents"
      ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { message: "lookup failed" } }) }) }) }
      : real.from(table as "patients");
    const spy = vi.spyOn(SupabaseAdmin, "client").mockReturnValue(broken);
    try {
      await DocumentService.discard(path);
    } finally {
      spy.mockRestore();
    }
    expect(await exists(path)).toBe(true);
    await DocumentService.discard(path);
    expect(await exists(path)).toBe(false);
  });
});

describe("who may add files", () => {
  it("a nurse can't add a hospital file, through the service or straight to storage", async () => {
    await expect(DocumentService.prepare(nurse.db, staffOf(one, nurse, "nurse"), { kind: "hospital" }, "a.pdf")).rejects.toBeInstanceOf(NotAllowedError);
    const direct = await upload(one, nurse, `${one.hospitalId}/hospital/${crypto.randomUUID()}.pdf`, good());
    expect(direct.error).not.toBeNull();
  });

  it("a nurse can add to her own patient but not to one who isn't hers", async () => {
    const target = { kind: "patient", patientId: ownPatient } as const;
    const path = await DocumentService.prepare(nurse.db, staffOf(one, nurse, "nurse"), target, "history.pdf");
    expect((await upload(one, nurse, path, good())).error).toBeNull();
    await DocumentService.finish(nurse.db, staffOf(one, nurse, "nurse"), target, null, path, "history.pdf");
    expect((await rows(one.hospitalId)).filter((row) => row.patient_id === ownPatient && row.file_name === "history.pdf")).toHaveLength(1);
    const theirs = { kind: "patient", patientId: otherPatient } as const;
    await expect(DocumentService.prepare(nurse.db, staffOf(one, nurse, "nurse"), theirs, "a.pdf")).rejects.toBeInstanceOf(NotAllowedError);
    expect((await upload(one, nurse, `${one.hospitalId}/patients/${otherPatient}/${crypto.randomUUID()}.pdf`, good())).error).not.toBeNull();
  });

  it("a nurse who isn't attached can neither list nor open the patient's file", async () => {
    const [own] = (await rows(one.hospitalId)).filter((row) => row.patient_id === ownPatient);
    expect((await stranger.db.from("documents").select("id").eq("id", own.id)).data).toEqual([]);
    await expect(DocumentService.link(stranger.db, own.id)).rejects.toBeInstanceOf(DocumentRefusedError);
    const signed = await stranger.db.storage.from(bucket).createSignedUrl(own.storage_path, 60);
    expect(signed.error).not.toBeNull();
    expect((await DocumentService.link(nurse.db, own.id)).startsWith("http")).toBe(true);
  });

  it("staff of another hospital can't list, open or add files", async () => {
    const [any] = await rows(one.hospitalId);
    expect((await outsider.db.from("documents").select("id")).data).toEqual([]);
    await expect(DocumentService.link(outsider.db, any.id)).rejects.toBeInstanceOf(DocumentRefusedError);
    expect((await outsider.db.storage.from(bucket).createSignedUrl(any.storage_path, 60)).error).not.toBeNull();
    expect((await outsider.db.storage.from(bucket).list(`${one.hospitalId}/hospital`)).data ?? []).toEqual([]);
    expect((await upload(one, outsider, `${one.hospitalId}/hospital/${crypto.randomUUID()}.pdf`, good())).error).not.toBeNull();
    const row = await outsider.db.from("documents").insert({ hospital_id: one.hospitalId, topic_id: kneeId, file_name: "x.pdf", storage_path: `${one.hospitalId}/hospital/${crypto.randomUUID()}.pdf`, uploaded_by: outsider.id });
    expect(row.error).not.toBeNull();
  });
});

describe("a stored file can't be changed after it was checked", () => {
  it("refuses any update to a document row, even by the admin", async () => {
    const [first] = await rows(one.hospitalId);
    for (const change of [{ file_name: "renamed.pdf" }, { status: "failed" }, { storage_path: `${one.hospitalId}/hospital/${crypto.randomUUID()}.pdf` }]) {
      const result = await one.admin.db.from("documents").update(change).eq("id", first.id).select("id");
      expect(result.error, JSON.stringify(change)).not.toBeNull();
    }
    expect((await rows(one.hospitalId)).find((row) => row.id === first.id)?.file_name).toBe(first.file_name);
  });

  it("refuses replacing the stored file in place", async () => {
    const [first] = await rows(one.hospitalId);
    const replace = await one.admin.db.storage.from(bucket).upload(first.storage_path, new Blob(["replaced"], { type: "application/pdf" }), { upsert: true, contentType: "application/pdf" });
    expect(replace.error).not.toBeNull();
    const update = await one.admin.db.storage.from(bucket).update(first.storage_path, new Blob(["replaced"], { type: "application/pdf" }), { contentType: "application/pdf" });
    expect(update.error).not.toBeNull();
    expect((await SupabaseAdmin.client().storage.from(bucket).download(first.storage_path)).error).toBeNull();
  });
});

describe("removing a file", () => {
  it("a nurse can't remove a hospital file, and the admin can, taking it out of storage too", async () => {
    const [hospitalFile] = (await rows(one.hospitalId)).filter((row) => row.patient_id === null);
    await expect(DocumentService.remove(nurse.db, staffOf(one, nurse, "nurse"), hospitalFile.id)).rejects.toBeInstanceOf(NotAllowedError);
    await DocumentService.remove(one.admin.db, admin(), hospitalFile.id);
    expect(await exists(hospitalFile.storage_path)).toBe(false);
    await expect(DocumentService.remove(one.admin.db, admin(), hospitalFile.id)).rejects.toThrow(/already removed/);
  });
});

describe("removing when storage can't delete", () => {
  it("reports a failure, still takes the row off, and doesn't pretend it worked", async () => {
    const target = { kind: "hospital" } as const;
    const path = await DocumentService.prepare(one.admin.db, admin(), target, "gone.pdf");
    await upload(one, one.admin, path, good());
    await DocumentService.finish(one.admin.db, admin(), target, { topicId: kneeId }, path, "gone.pdf");
    const saved = (await rows(one.hospitalId)).find((row) => row.storage_path === path)!;
    await SupabaseAdmin.client().storage.from(bucket).remove([path]);
    await expect(DocumentService.remove(one.admin.db, admin(), saved.id)).rejects.toBeInstanceOf(StorageError);
    expect((await rows(one.hospitalId)).some((row) => row.id === saved.id)).toBe(false);
  });
});

describe("which hospital files Asha will use", () => {
  const file = (id: string, topicId: string): DocumentItem => ({ id, fileName: `${id}.pdf`, createdAt: "", uploaderName: null, topicId, guide: "ready" });
  const surgery = { id: "s1", name: "Knee replacement" };
  const general = { id: "g1" };
  const conditions = [{ id: "c1", name: "Diabetes" }, { id: "c2", name: "Asthma" }];

  it("uses the surgery's own files, even when there are several", () => {
    const picked = DocumentSelection.choose(surgery, [], [file("a", "s1"), file("b", "s1"), file("g", "g1")], general);
    expect(picked.surgery.files.map((item) => item.id)).toEqual(["a", "b"]);
    expect(picked.surgery.usingGeneral).toBe(false);
    expect(picked.basicOnly).toBe(false);
  });

  it("falls back to the General files when the surgery has none", () => {
    const picked = DocumentSelection.choose(surgery, [], [file("g", "g1")], general);
    expect(picked.surgery.files.map((item) => item.id)).toEqual(["g"]);
    expect(picked.surgery.usingGeneral).toBe(true);
    expect(picked.basicOnly).toBe(false);
  });

  it("asks only the basic questions when there is neither", () => {
    const picked = DocumentSelection.choose(surgery, [], [file("x", "other")], general);
    expect(picked.basicOnly).toBe(true);
    expect(picked.surgery.files).toEqual([]);
  });

  it("lists each condition with its files or none", () => {
    const picked = DocumentSelection.choose(surgery, conditions, [file("d", "c1")], general);
    expect(picked.conditions).toEqual([
      { name: "Diabetes", files: [file("d", "c1")] },
      { name: "Asthma", files: [] },
    ]);
  });
});

describe("what the documents page shows", () => {
  it("counts patients per surgery and condition so topics with patients but no file stand out", async () => {
    await one.admin.db.from("patient_conditions").insert({ hospital_id: one.hospitalId, patient_id: ownPatient, topic_id: (await one.admin.db.from("care_topics").select("id").eq("name", "Diabetes").single()).data!.id });
    const coverage = await DocumentService.coverage(one.admin.db);
    const knee = coverage.find((topic) => topic.name === "Knee replacement")!;
    expect(knee.patients).toBe(2);
    expect(knee.files.every((file) => file.fileName === "twice.pdf")).toBe(true);
    const diabetes = coverage.find((topic) => topic.name === "Diabetes")!;
    expect(diabetes.patients).toBe(1);
    expect(diabetes.files.length).toBeGreaterThan(0);
  });
});
