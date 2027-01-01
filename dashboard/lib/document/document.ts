import { NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { DocumentChecker } from "@/lib/document/checker";
import { DocumentConstant } from "@/lib/document/constant";
import { DocumentRefusedError } from "@/lib/document/error";
import { GuideUtil } from "@/lib/guide/util";
import type { DocumentItem, FileKind, TopicFiles, TopicPick, UploadTarget } from "@/lib/document/type";
import { PatientAccess } from "@/lib/patient/access";
import { PatientService } from "@/lib/patient/patient";
import { PatientUtil } from "@/lib/patient/util";
import { StorageError } from "@/lib/supabase/error";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseConstant } from "@/lib/supabase/constant";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class DocumentService {
  static extension(fileName: string): FileKind {
    const ext = fileName.trim().toLowerCase().split(".").pop() ?? "";
    const found = DocumentConstant.EXTENSIONS.find((value) => value === ext);
    if (!found) throw new DocumentRefusedError("Only PDF and Word (.docx) files can be uploaded.");
    return found;
  }

  static folder(staff: SessionStaff, target: UploadTarget): string {
    return target.kind === "hospital" ? `${staff.hospitalId}/hospital/` : `${staff.hospitalId}/patients/${target.patientId}/`;
  }

  static async authorise(db: Db, staff: SessionStaff, target: UploadTarget): Promise<void> {
    if (!target || (target.kind !== "hospital" && target.kind !== "patient")) throw new DocumentRefusedError("That upload wasn't started properly. Please try again.");
    if (target.kind === "hospital") {
      if (staff.role !== "admin") throw new NotAllowedError("Only the hospital admin can add hospital files.");
      return;
    }
    if (!PatientUtil.isId(target.patientId)) throw new NotAllowedError("That patient isn't in your hospital.");
    const patient = await PatientService.get(db, target.patientId);
    if (!PatientAccess.canEdit(staff, patient)) throw new NotAllowedError("You can add files only for patients who are attached to you.");
  }

  static async prepare(db: Db, staff: SessionStaff, target: UploadTarget, fileName: string): Promise<string> {
    await DocumentService.authorise(db, staff, target);
    const ext = DocumentService.extension(fileName);
    return `${DocumentService.folder(staff, target)}${crypto.randomUUID()}.${ext}`;
  }

  static pathKind(staff: SessionStaff, target: UploadTarget, path: string): FileKind {
    const folder = DocumentService.folder(staff, target);
    const rest = path.startsWith(folder) ? path.slice(folder.length) : "";
    const match = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$/.exec(rest);
    if (!match) throw new DocumentRefusedError("That upload wasn't started properly. Please try again.");
    return match[1] as FileKind;
  }

  static async finish(db: Db, staff: SessionStaff, target: UploadTarget, pick: TopicPick | null, path: string, fileName: string): Promise<string | null> {
    const kind = DocumentService.pathKind(staff, target, path);
    const name = String(fileName).trim().slice(0, DocumentConstant.MAX_NAME);
    try {
      await DocumentService.authorise(db, staff, target);
      if (!name) throw new DocumentRefusedError("The file has no name.");
      if (await DocumentService.alreadySaved(db, staff, target, path)) return null;
      const { data, error } = await db.storage.from(SupabaseConstant.BUCKET).download(path);
      if (error || !data) throw new DocumentRefusedError("The upload didn't arrive. Please try again.");
      await DocumentChecker.check(new Uint8Array(await data.arrayBuffer()), kind);
      const topicId = target.kind === "hospital" ? await DocumentService.topicFor(db, staff, pick) : null;
      const saved = await db
        .from("documents")
        .insert({
          hospital_id: staff.hospitalId,
          topic_id: topicId,
          patient_id: target.kind === "patient" ? target.patientId : null,
          file_name: name,
          storage_path: path,
          status: target.kind === "hospital" ? "processing" : "ready",
          uploaded_by: staff.id,
        })
        .select("id");
      if (saved.error?.code === "23505" && (await DocumentService.alreadySaved(db, staff, target, path))) return null;
      SupabaseUtil.check(saved.error);
      if (!saved.data?.length) throw new NotAllowedError("You're not allowed to add this file.");
      return target.kind === "hospital" ? saved.data[0].id : null;
    } catch (error) {
      await DocumentService.discard(path);
      throw error;
    }
  }

  static async alreadySaved(db: Db, staff: SessionStaff, target: UploadTarget, path: string): Promise<boolean> {
    const { data, error } = await db.from("documents").select("uploaded_by, patient_id").eq("storage_path", path).maybeSingle();
    SupabaseUtil.check(error);
    if (!data) return false;
    const sameTarget = target.kind === "patient" ? data.patient_id === target.patientId : data.patient_id === null;
    if (data.uploaded_by !== staff.id || !sameTarget) throw new DocumentRefusedError("That upload was already used for another file.");
    return true;
  }

  static async discard(path: string): Promise<void> {
    const admin = SupabaseAdmin.client();
    const { data, error } = await admin.from("documents").select("id").eq("storage_path", path).maybeSingle();
    if (!error && !data) await admin.storage.from(SupabaseConstant.BUCKET).remove([path]);
  }

  static async topicFor(db: Db, staff: SessionStaff, pick: TopicPick | null): Promise<string> {
    if (!pick || typeof pick !== "object") throw new DocumentRefusedError("Choose a surgery, a condition or General for this file.");
    if ("topicId" in pick) {
      if (typeof pick.topicId !== "string" || !PatientUtil.isId(pick.topicId)) throw new DocumentRefusedError("That surgery or condition is no longer in your list.");
      const { data, error } = await db.from("care_topics").select("id").eq("id", pick.topicId).maybeSingle();
      SupabaseUtil.check(error);
      if (!data) throw new DocumentRefusedError("That surgery or condition is no longer in your list.");
      return data.id;
    }
    if (pick.newKind !== "surgery" && pick.newKind !== "condition") throw new DocumentRefusedError("A new name can be added only as a surgery or a condition.");
    const name = PatientUtil.normalizeName(String(pick.newName ?? ""));
    if (!name || name.length > 120) throw new DocumentRefusedError("Type a name for the new surgery or condition (up to 120 characters).");
    return DocumentService.ensureTopic(db, staff, pick.newKind, name);
  }

  static async ensureTopic(db: Db, staff: SessionStaff, kind: "surgery" | "condition", name: string): Promise<string> {
    const topics = await SupabaseUtil.readAll((from, to) => db.from("care_topics").select("id, name").eq("kind", kind).order("id").range(from, to));
    const aliases = await SupabaseUtil.readAll((from, to) => db.from("topic_aliases").select("topic_id, alias").eq("kind", kind).order("id").range(from, to));
    const key = name.toLowerCase();
    const same = topics.find((topic) => topic.name.toLowerCase() === key)?.id ?? aliases.find((alias) => alias.alias.toLowerCase() === key)?.topic_id;
    if (same) return same;
    const made = await db.from("care_topics").insert({ hospital_id: staff.hospitalId, kind, name }).select("id").single();
    SupabaseUtil.check(made.error);
    return made.data!.id;
  }

  static async remove(db: Db, staff: SessionStaff, documentId: string): Promise<void> {
    if (!PatientUtil.isId(String(documentId))) throw new DocumentRefusedError("That file isn't available to you.");
    const found = await db.from("documents").select("id, patient_id, storage_path").eq("id", documentId).maybeSingle();
    SupabaseUtil.check(found.error);
    if (!found.data) throw new DocumentRefusedError("That file was already removed. Reload the page to see the latest.");
    await DocumentService.authorise(db, staff, found.data.patient_id ? { kind: "patient", patientId: found.data.patient_id } : { kind: "hospital" });
    const gone = await db.from("documents").delete().eq("id", documentId).select("id");
    SupabaseUtil.check(gone.error);
    if (!gone.data?.length) throw new DocumentRefusedError("That file was already removed. Reload the page to see the latest.");
    const stored = await db.storage.from(SupabaseConstant.BUCKET).remove([found.data.storage_path]);
    if (stored.error || !stored.data?.length) throw new StorageError("The file was taken off the list, but could not be deleted from storage.");
  }

  static async link(db: Db, documentId: string): Promise<string> {
    if (!PatientUtil.isId(String(documentId))) throw new DocumentRefusedError("That file isn't available to you.");
    const found = await db.from("documents").select("storage_path").eq("id", documentId).maybeSingle();
    SupabaseUtil.check(found.error);
    if (!found.data) throw new DocumentRefusedError("That file isn't available to you.");
    const signed = await db.storage.from(SupabaseConstant.BUCKET).createSignedUrl(found.data.storage_path, DocumentConstant.LINK_SECONDS);
    if (signed.error || !signed.data) throw new DocumentRefusedError("That file isn't available to you.");
    return signed.data.signedUrl;
  }

  static item(row: { id: string; file_name: string; created_at: string; topic_id: string | null; status: string; index_started_at: string | null; uploader: { full_name: string } | null }): DocumentItem {
    return { id: row.id, fileName: row.file_name, createdAt: row.created_at, uploaderName: row.uploader?.full_name ?? null, topicId: row.topic_id, guide: GuideUtil.state(row.status, row.index_started_at ?? row.created_at, Date.now()) };
  }

  static async hospitalFiles(db: Db): Promise<DocumentItem[]> {
    const rows = await SupabaseUtil.readAll((from, to) =>
      db
        .from("documents")
        .select("id, file_name, created_at, topic_id, status, index_started_at, uploader:staff!documents_uploaded_by_same_hospital_fk(full_name)")
        .is("patient_id", null)
        .order("created_at")
        .order("id")
        .range(from, to),
    );
    return rows.map((row) => DocumentService.item(row));
  }

  static async patientFiles(db: Db, patientId: string): Promise<DocumentItem[]> {
    const { data, error } = await db
      .from("documents")
      .select("id, file_name, created_at, topic_id, status, index_started_at, uploader:staff!documents_uploaded_by_same_hospital_fk(full_name)")
      .eq("patient_id", patientId)
      .order("created_at");
    SupabaseUtil.check(error);
    return (data ?? []).map((row) => DocumentService.item(row));
  }

  static async coverage(db: Db): Promise<TopicFiles[]> {
    const [topics, files, surgeries, conditions] = await Promise.all([
      SupabaseUtil.readAll((from, to) => db.from("care_topics").select("id, kind, name").order("name").order("id").range(from, to)),
      DocumentService.hospitalFiles(db),
      SupabaseUtil.readAll((from, to) => db.from("patients").select("id, surgery_id").order("id").range(from, to)),
      SupabaseUtil.readAll((from, to) => db.from("patient_conditions").select("patient_id, topic_id").order("patient_id").order("topic_id").range(from, to)),
    ]);
    const counts = new Map<string, number>();
    for (const row of surgeries) counts.set(row.surgery_id, (counts.get(row.surgery_id) ?? 0) + 1);
    for (const row of conditions) counts.set(row.topic_id, (counts.get(row.topic_id) ?? 0) + 1);
    return topics.map((topic) => ({ ...topic, files: files.filter((file) => file.topicId === topic.id), patients: counts.get(topic.id) ?? 0 }));
  }
}
