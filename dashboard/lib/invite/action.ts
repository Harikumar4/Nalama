"use server";

import { revalidatePath } from "next/cache";
import { AuthConstant } from "@/lib/auth/constant";
import { Session } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { FormUtil } from "@/lib/form/util";
import { InviteService } from "@/lib/invite/invite";

export type LinkState = FormState & { link?: string };

export async function createInvite(previous: LinkState, form: FormData): Promise<LinkState> {
  const values = FormUtil.values(form);
  try {
    const { staff, db } = await Session.requireAdmin();
    const role = AuthUtil.inviteRole(AuthUtil.text(form, "role"));
    const fullName = AuthUtil.text(form, "fullName", true, AuthConstant.NAME_MAX);
    const link = await InviteService.createJoin(staff, db, role, fullName);
    revalidatePath("/staff");
    return { ok: true, link };
  } catch (error) {
    return FormUtil.fail(error, values);
  }
}

export async function createResetLink(staffId: string): Promise<LinkState> {
  try {
    const { staff, db } = await Session.requireAdmin();
    const link = await InviteService.createReset(staff, db, staffId);
    revalidatePath("/staff");
    return { ok: true, link };
  } catch (error) {
    return FormUtil.fail(error);
  }
}

export async function deactivateStaff(staffId: string): Promise<FormState> {
  try {
    const { staff, db } = await Session.requireAdmin();
    await InviteService.deactivate(staff, db, staffId);
    revalidatePath("/staff");
    return { ok: true };
  } catch (error) {
    return FormUtil.fail(error);
  }
}
