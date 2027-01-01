import { EmbedClient } from "@/lib/guide/embed";
import { EmbedConfigError, EmbedError, GuideReadError } from "@/lib/guide/error";
import { GuideCutter } from "@/lib/guide/cutter";
import { GuideReader } from "@/lib/guide/reader";
import { GuideStore } from "@/lib/guide/store";
import type { GuideClaim, GuideIndexStatus } from "@/lib/guide/type";

export type GuideEmbedder = Pick<EmbedClient, "vectors">;

export type GuideSaver = Pick<GuideStore, "claim" | "download" | "save" | "fail">;

export class GuideIndexer {
  static async run(documentId: string, store: GuideSaver = GuideStore.admin(), embedder?: GuideEmbedder): Promise<GuideIndexStatus> {
    const claim = await store.claim(documentId);
    if (claim.status !== "claimed") return GuideIndexer.done(documentId, "refused");
    return GuideIndexer.work(documentId, claim, store, embedder);
  }

  static async work(documentId: string, claim: Extract<GuideClaim, { status: "claimed" }>, store: GuideSaver = GuideStore.admin(), embedder?: GuideEmbedder): Promise<GuideIndexStatus> {
    try {
      const pages = await GuideReader.pages(await store.download(claim.storagePath), claim.kind);
      const passages = GuideCutter.cut(claim.fileName, pages);
      if (passages.length === 0) throw new GuideReadError("no text found");
      const vectors = await (embedder ?? EmbedClient.fromEnv()).vectors(passages.map((passage) => passage.content));
      if (vectors.length !== passages.length) throw new EmbedError("vector count differs", false);
      const saved = await store.save(documentId, claim.attempt, passages.map((passage, index) => ({ page: passage.page, content: passage.content, embedding: vectors[index] })));
      return GuideIndexer.done(documentId, saved ? "ready" : "refused");
    } catch (error) {
      if (!(error instanceof EmbedError) && !(error instanceof EmbedConfigError) && !(error instanceof GuideReadError)) throw error;
      console.error("[GuideIndexer.work] file not made ready for search | documentId=%s attempt=%s reason=%s", documentId, claim.attempt, error.message);
      await store.fail(documentId, claim.attempt, error.name);
      return GuideIndexer.done(documentId, "failed");
    }
  }

  static done(documentId: string, status: GuideIndexStatus): GuideIndexStatus {
    console.info("[GuideIndexer.run] done | documentId=%s status=%s", documentId, status);
    return status;
  }
}
