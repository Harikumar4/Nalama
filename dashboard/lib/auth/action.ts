"use server";

import { redirect } from "next/navigation";
import { AuthConstant } from "@/lib/auth/constant";
import { LoginService } from "@/lib/auth/login";
import { SignupService } from "@/lib/auth/signup";
import type { FormState } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { FormUtil } from "@/lib/form/util";
import { InviteService } from "@/lib/invite/invite";

export async function signUp(previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  let username = "";
  let password = "";
  try {
    username = AuthUtil.username(AuthUtil.text(form, "username", true, 32));
    password = AuthUtil.password(AuthUtil.text(form, "password", true, AuthConstant.PASSWORD_MAX));
    await SignupService.create({
      adminName: AuthUtil.text(form, "adminName", true, AuthConstant.NAME_MAX),
      username,
      password,
      recoveryEmail: AuthUtil.email(AuthUtil.text(form, "recoveryEmail")),
      hospitalName: AuthUtil.text(form, "hospitalName", true, 120),
      city: AuthUtil.text(form, "city", true, 80),
      phone: AuthUtil.phone("phone", AuthUtil.text(form, "phone")),
      emergencyPhone: AuthUtil.text(form, "emergencyPhone", false)
        ? AuthUtil.phone("emergencyPhone", AuthUtil.text(form, "emergencyPhone", false))
        : AuthConstant.DEFAULT_EMERGENCY,
      defaultLanguage: AuthUtil.language(AuthUtil.text(form, "defaultLanguage")),
      callingStart: AuthUtil.time("callingStart", AuthUtil.text(form, "callingStart")),
      callingEnd: AuthUtil.time("callingEnd", AuthUtil.text(form, "callingEnd")),
    });
    await LoginService.signIn(username, password);
  } catch (error) {
    return FormUtil.fail(error, values);
  }
  redirect(AuthConstant.HOME_PATH);
}

export async function signIn(previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  try {
    const username = AuthUtil.text(form, "username", true, 32);
    const password = AuthUtil.text(form, "password", true, AuthConstant.PASSWORD_MAX);
    await LoginService.signIn(username, password);
  } catch (error) {
    return FormUtil.fail(error, values);
  }
  redirect(AuthConstant.HOME_PATH);
}

export async function signOut(): Promise<void> {
  await LoginService.signOut();
  redirect("/");
}

export async function joinWithInvite(token: string, previous: FormState, form: FormData): Promise<FormState> {
  const values = FormUtil.values(form);
  let username = "";
  let password = "";
  try {
    username = AuthUtil.username(AuthUtil.text(form, "username", true, 32));
    password = AuthUtil.password(AuthUtil.text(form, "password", true, AuthConstant.PASSWORD_MAX));
    await InviteService.acceptJoin(token, username, password);
    await LoginService.signIn(username, password);
  } catch (error) {
    return FormUtil.fail(error, values);
  }
  redirect(AuthConstant.HOME_PATH);
}

export async function resetWithInvite(token: string, previous: FormState, form: FormData): Promise<FormState> {
  let username = "";
  let password = "";
  try {
    password = AuthUtil.password(AuthUtil.text(form, "password", true, AuthConstant.PASSWORD_MAX));
    username = await InviteService.acceptReset(token, password);
    await LoginService.signIn(username, password);
  } catch (error) {
    return FormUtil.fail(error);
  }
  redirect(AuthConstant.HOME_PATH);
}
