import { GuideReadError, GuideReplyError } from "@/lib/guide/error";
import { GuideReader } from "@/lib/guide/reader";
import type { GuideClaim, GuideFound, GuideSavedPassage } from "@/lib/guide/type";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseConstant } from "@/lib/supabase/constant";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class GuideStore {
  constructor(private readonly db: Db) {}

  static admin(): GuideStore {
    return new GuideStore(SupabaseAdmin.client());
  }

  async claim(documentId: string): Promise<GuideClaim> {
    const { data, error } = await this.db.rpc("claim_guide_index", { p_document_id: documentId });
    SupabaseUtil.check(error);
    if (typeof data !== "object" || data === null || Array.isArray(data)) throw new GuideReplyError("claim");
    if (data.status !== "claimed") return { status: "refused" };
    const { attempt, hospital_id: hospitalId, file_name: fileName, storage_path: storagePath } = data;
    if (typeof attempt !== "number" || typeof hospitalId !== "string" || typeof fileName !== "string" || typeof storagePath !== "string") throw new GuideReplyError("claim");
    return { status: "claimed", attempt, hospitalId, fileName, storagePath, kind: GuideReader.kind(storagePath) };
  }

  async download(storagePath: string): Promise<Uint8Array> {
    const { data, error } = await this.db.storage.from(SupabaseConstant.BUCKET).download(storagePath);
    if (error || !data) throw new GuideReadError("the stored file is missing");
    return new Uint8Array(await data.arrayBuffer());
  }

  async save(documentId: string, attempt: number, passages: GuideSavedPassage[]): Promise<boolean> {
    const { data, error } = await this.db.rpc("save_guide_passages", { p_document_id: documentId, p_attempt: attempt, p_passages: passages });
    SupabaseUtil.check(error);
    return data === true;
  }

  async fail(documentId: string, attempt: number, reason: string): Promise<boolean> {
    const { data, error } = await this.db.rpc("fail_guide_index", { p_document_id: documentId, p_attempt: attempt, p_error: reason });
    SupabaseUtil.check(error);
    return data === true;
  }

  async search(hospitalId: string, topicIds: string[], vector: number[], count: number): Promise<GuideFound[]> {
    const { data, error } = await this.db.rpc("search_guide_passages", { p_hospital_id: hospitalId, p_topic_ids: topicIds, p_embedding: JSON.stringify(vector), p_count: count });
    SupabaseUtil.check(error);
    return (data ?? []).map((row) => ({ chunkId: row.chunk_id, documentId: row.document_id, topicId: row.topic_id, fileName: row.file_name, page: row.page, content: row.content, distance: row.distance }));
  }

  async waiting(): Promise<{ id: string; fileName: string }[]> {
    const files = await SupabaseUtil.readAll((from, to) => this.db.from("documents").select("id, file_name, status").is("patient_id", null).order("created_at").order("id").range(from, to));
    const out: { id: string; fileName: string }[] = [];
    for (const file of files) {
      const { count, error } = await this.db.from("document_chunks").select("id", { count: "exact", head: true }).eq("document_id", file.id);
      SupabaseUtil.check(error);
      if (file.status !== "ready" || !count) out.push({ id: file.id, fileName: file.file_name });
    }
    return out;
  }
}
