"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { Session } from "@/lib/auth/session";
import { FormUtil } from "@/lib/form/util";
import { DocumentService } from "@/lib/document/document";
import { GuideIndexer } from "@/lib/guide/indexer";
import type { DocumentResult, PrepareResult, TopicPick, UploadTarget } from "@/lib/document/type";
import { PatientPath } from "@/lib/patient/path";
import { PlanService } from "@/lib/plan/plan";

export async function prepareUpload(target: UploadTarget, fileName: string): Promise<PrepareResult> {
  try {
    const { staff, db } = await Session.require();
    return { path: await DocumentService.prepare(db, staff, target, String(fileName)) };
  } catch (error) {
    return { error: FormUtil.fail(error).error };
  }
}

export async function finishUpload(target: UploadTarget, pick: TopicPick | null, path: string, fileName: string): Promise<DocumentResult> {
  try {
    const { staff, db } = await Session.require();
    const guideId = await DocumentService.finish(db, staff, target, pick, String(path), String(fileName));
    if (guideId) after(() => GuideIndexer.run(guideId));
    if (target.kind === "patient") {
      const { patientId } = target;
      after(() => PlanService.refresh(patientId));
      PatientPath.revalidate(patientId);
    }
    revalidatePath("/documents");
    return { ok: true };
  } catch (error) {
    return { error: FormUtil.fail(error).error };
  }
}

export async function removeDocument(documentId: string, patientId: string | null): Promise<DocumentResult> {
  try {
    const { staff, db } = await Session.require();
    await DocumentService.remove(db, staff, documentId);
    if (patientId) {
      after(() => PlanService.refresh(patientId));
      PatientPath.revalidate(patientId);
    }
    revalidatePath("/documents");
    return { ok: true };
  } catch (error) {
    if (patientId) PatientPath.revalidate(patientId);
    revalidatePath("/documents");
    return { error: FormUtil.fail(error).error };
  }
}

export async function openDocument(documentId: string): Promise<DocumentResult> {
  try {
    const { db } = await Session.require();
    return { url: await DocumentService.link(db, documentId) };
  } catch (error) {
    return { error: FormUtil.fail(error).error };
  }
}
