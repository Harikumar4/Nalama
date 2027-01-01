import { EmbedConfigError, EmbedError } from "@/lib/guide/error";
import { GuideSearch } from "@/lib/guide/search";
import type { GuideFound, GuideSearchInput } from "@/lib/guide/type";
import { PatientUtil } from "@/lib/patient/util";
import { PlanBuilder } from "@/lib/plan/builder";
import { PlanClient } from "@/lib/plan/client";
import { PlanConstant } from "@/lib/plan/constant";
import { PlanAnswerError, PlanConfigError, PlanModelError, PlanReplyError } from "@/lib/plan/error";
import { PlanFileReader } from "@/lib/plan/reader";
import { PlanStore } from "@/lib/plan/store";
import type { PlanAnswer, PlanClaimed, PlanMaterial, PlanQuestion, PlanRunStatus, PlanSource, PlanState, PlanStatus, PlanView } from "@/lib/plan/type";
import { PlanUtil } from "@/lib/plan/util";
import { DatabaseError, SupabaseConfigError } from "@/lib/supabase/error";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export type PlanWriter = Pick<PlanClient, "answer">;

export type PlanSaver = Pick<PlanStore, "claim" | "save" | "fail" | "download">;

export type PlanSearcher = (input: GuideSearchInput) => Promise<GuideFound[]>;

export class PlanService {
  static async view(db: Db, patientId: string): Promise<PlanView> {
    const [plan, rows, patient, next] = await Promise.all([
      db.from("next_plans").select("status, started_at, day, left_out, guides_searched").eq("patient_id", patientId).maybeSingle(),
      db.from("next_questions").select("id, position, question, source, topic, document_id, page, passage, state, original").eq("patient_id", patientId).is("used_in_call_id", null).order("position"),
      db.from("patients").select("discharge_date").eq("id", patientId).maybeSingle(),
      db.from("calls").select("scheduled_at").eq("patient_id", patientId).eq("status", "scheduled").order("scheduled_at").limit(1),
    ]);
    for (const reply of [plan, rows, patient, next]) SupabaseUtil.check(reply.error);
    const fileIds = [...new Set((rows.data ?? []).flatMap((row) => (row.document_id ? [row.document_id] : [])))];
    const files = fileIds.length > 0 ? await db.from("documents").select("id, file_name").in("id", fileIds) : { data: [], error: null };
    SupabaseUtil.check(files.error);
    const names = new Map((files.data ?? []).map((file) => [file.id, file.file_name]));
    const all = (rows.data ?? []).map((row): PlanQuestion => ({ id: row.id, position: row.position, question: row.question, source: row.source as PlanSource, topic: row.topic, fileName: row.document_id ? (names.get(row.document_id) ?? null) : null, page: row.page, passage: row.passage, state: row.state as PlanState, original: row.original }));
    const questions = all.filter((row) => row.state !== "removed");
    for (const topic of PlanConstant.TOPICS) {
      if (!questions.some((row) => row.topic === topic)) questions.push({ id: `safety-${topic}`, position: questions.length + 1, question: PlanConstant.SAFETY[topic], source: "basic", topic, fileName: null, page: null, passage: null, state: "written", original: null });
    }
    const today = patient.data ? PlanUtil.day(patient.data.discharge_date, next.data?.[0]?.scheduled_at ?? null, new Date()) : null;
    const stored = (plan.data?.status ?? "waiting") as PlanStatus;
    const drifted = stored === "ready" && today !== null && typeof plan.data?.day === "number" && Math.abs(plan.data.day - today) > PlanConstant.DAY_DRIFT;
    return {
      status: drifted ? "waiting" : stored,
      stuck: stored === "writing" && Date.now() - Date.parse(plan.data?.started_at ?? "") > PlanConstant.STUCK_MS,
      questions,
      removed: all.filter((row) => row.state === "removed"),
      long: questions.length > PlanConstant.LIMIT,
      leftOut: plan.data?.left_out ?? false,
      guidesSearched: plan.data?.guides_searched ?? true,
      day: plan.data?.day ?? null,
    };
  }

  static async refresh(patientId: string): Promise<void> {
    try {
      await PlanService.run(patientId);
    } catch (error) {
      if (!(error instanceof DatabaseError) && !(error instanceof SupabaseConfigError) && !(error instanceof PlanReplyError)) throw error;
      console.error("[PlanService.refresh] plan not written | patientId=%s reason=%s", patientId, error.message);
    }
  }

  static async refreshForCall(callId: string): Promise<void> {
    try {
      const patientId = PatientUtil.isId(String(callId)) ? await PlanStore.admin().patientOfCall(callId) : null;
      if (patientId) await PlanService.refresh(patientId);
    } catch (error) {
      if (!(error instanceof DatabaseError) && !(error instanceof SupabaseConfigError)) throw error;
      console.error("[PlanService.refreshForCall] plan not written | callId=%s reason=%s", callId, error.message);
    }
  }

  static async run(patientId: string, store: PlanSaver = PlanStore.admin(), writer?: PlanWriter, search: PlanSearcher = (input) => GuideSearch.find(input), round = 1): Promise<PlanRunStatus> {
    if (!PatientUtil.isId(String(patientId))) return "refused";
    const claim = await store.claim(patientId);
    if (claim.status !== "claimed") return PlanService.done(patientId, "refused");
    try {
      const material = await PlanService.material(claim, store, search);
      const answer = await PlanService.ask(material, writer ?? PlanClient.fromEnv(), 1);
      if (await store.save(patientId, claim.attempt, claim.version, PlanBuilder.build(answer, material))) return PlanService.done(patientId, "ready");
      if (round >= PlanConstant.REWRITES) return PlanService.done(patientId, "refused");
      return PlanService.run(patientId, store, writer, search, round + 1);
    } catch (error) {
      if (!(error instanceof PlanAnswerError) && !(error instanceof PlanModelError) && !(error instanceof PlanConfigError)) throw error;
      console.error("[PlanService.run] plan failed | patientId=%s attempt=%s reason=%s", patientId, claim.attempt, error.message);
      await store.fail(patientId, claim.attempt);
      return PlanService.done(patientId, "failed");
    }
  }

  static async material(claim: PlanClaimed, store: Pick<PlanStore, "download">, search: PlanSearcher): Promise<PlanMaterial> {
    const own = await PlanFileReader.read(claim.files, (path) => store.download(path));
    const found = claim.guides.length > 0 ? await PlanService.passages(claim, search) : [];
    return {
      claim,
      files: own.files,
      passages: (found ?? []).map((passage, index) => ({ number: index + 1, documentId: passage.documentId, fileName: passage.fileName, page: passage.page, content: passage.content })),
      leftOut: own.leftOut,
      guidesSearched: found !== null,
    };
  }

  static async passages(claim: PlanClaimed, search: PlanSearcher): Promise<GuideFound[] | null> {
    try {
      const ready = new Set(claim.guides.map((guide) => guide.id));
      const found = await search({
        hospitalId: claim.hospitalId,
        surgery: claim.surgery,
        conditions: claim.conditions,
        general: claim.general,
        files: claim.guides.map((guide) => ({ id: guide.id, fileName: guide.fileName, createdAt: guide.createdAt, uploaderName: null, topicId: guide.topicId, guide: "ready" })),
        day: claim.day,
        problems: claim.lastCall?.problems ?? [],
      });
      return found.filter((passage) => ready.has(passage.documentId));
    } catch (error) {
      if (!(error instanceof EmbedError) && !(error instanceof EmbedConfigError) && !(error instanceof DatabaseError)) throw error;
      console.warn("[PlanService.passages] guide search did not work, writing without guides | reason=%s", error.message);
      return null;
    }
  }

  static async ask(material: PlanMaterial, writer: PlanWriter, attempt: number): Promise<PlanAnswer> {
    try {
      return await writer.answer(material);
    } catch (error) {
      if (!(error instanceof PlanAnswerError) || attempt >= PlanConstant.TRIES) throw error;
      console.warn("[PlanService.ask] answer unusable, trying again | try=%s reason=%s", attempt, error.message);
      return PlanService.ask(material, writer, attempt + 1);
    }
  }

  static done(patientId: string, status: PlanRunStatus): PlanRunStatus {
    console.info("[PlanService.run] plan done | patientId=%s status=%s", patientId, status);
    return status;
  }
}
