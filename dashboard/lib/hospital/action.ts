"use server";

import { revalidatePath } from "next/cache";
import { Session } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/type";
import { FormUtil } from "@/lib/form/util";
import { HospitalConstant } from "@/lib/hospital/constant";
import { SettingsForm } from "@/lib/hospital/form";
import { SettingsService } from "@/lib/hospital/settings";

export async function saveSettings(previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  try {
    const { staff, db } = await Session.requireAdmin();
    const { outside } = await SettingsService.save(db, staff, SettingsForm.parse(form));
    revalidatePath("/", "layout");
    revalidatePath(HospitalConstant.SETTINGS_PATH);
    const message =
      outside === 0
        ? "Saved."
        : `Saved. ${outside} upcoming ${outside === 1 ? "call is" : "calls are"} outside the new calling hours. Move or cancel ${outside === 1 ? "it" : "them"} on the patient's page.`;
    return { ok: true, message, values };
  } catch (error) {
    return FormUtil.fail(error, values);
  }
}
