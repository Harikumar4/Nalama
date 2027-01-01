"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { NotAllowedError } from "@/lib/auth/error";
import { Session } from "@/lib/auth/session";
import { DocumentRefusedError } from "@/lib/document/error";
import { FormUtil } from "@/lib/form/util";
import { GuideConstant } from "@/lib/guide/constant";
import { GuideIndexer } from "@/lib/guide/indexer";
import { GuideStore } from "@/lib/guide/store";
import type { GuideResult } from "@/lib/guide/type";
import { PatientUtil } from "@/lib/patient/util";
import { SupabaseUtil } from "@/lib/supabase/util";

export async function retryGuide(documentId: string): Promise<GuideResult> {
  try {
    const { staff, db } = await Session.require();
    if (staff.role !== "admin") throw new NotAllowedError(GuideConstant.MESSAGE.adminOnly);
    if (!PatientUtil.isId(String(documentId))) throw new DocumentRefusedError(GuideConstant.MESSAGE.gone);
    const found = await db.from("documents").select("id").eq("id", documentId).is("patient_id", null).maybeSingle();
    SupabaseUtil.check(found.error);
    if (!found.data) throw new DocumentRefusedError(GuideConstant.MESSAGE.gone);
    const id = found.data.id;
    const store = GuideStore.admin();
    const claim = await store.claim(id);
    if (claim.status !== "claimed") throw new DocumentRefusedError(GuideConstant.MESSAGE.busy);
    after(() => GuideIndexer.work(id, claim, store));
    revalidatePath("/documents");
    return { ok: true };
  } catch (error) {
    return { error: FormUtil.fail(error).error };
  }
}
