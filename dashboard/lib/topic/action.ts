"use server";

import { revalidatePath } from "next/cache";
import { Session } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/type";
import { FormUtil } from "@/lib/form/util";
import { PatientUtil } from "@/lib/patient/util";
import { TopicJoinError } from "@/lib/topic/error";
import { TopicJoin } from "@/lib/topic/join";

export async function joinTopics(previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  try {
    const { db } = await Session.requireAdmin();
    const keep = String(form.get("keepId") ?? "");
    const drop = String(form.get("dropId") ?? "");
    if (!PatientUtil.isId(keep) || !PatientUtil.isId(drop)) throw new TopicJoinError("Pick the two names to join.");
    const moved = await TopicJoin.join(db, keep, drop);
    revalidatePath("/documents");
    revalidatePath("/patients", "layout");
    return { ok: true, message: `Joined. ${moved.patients} ${moved.patients === 1 ? "patient" : "patients"} and ${moved.files} ${moved.files === 1 ? "file" : "files"} moved.` };
  } catch (error) {
    return FormUtil.fail(error, values);
  }
}
