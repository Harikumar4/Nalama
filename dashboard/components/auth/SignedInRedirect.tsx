import { redirect } from "next/navigation";
import { AuthConstant } from "@/lib/auth/constant";
import { Session } from "@/lib/auth/session";

export async function SignedInRedirect() {
  if (await Session.current()) redirect(AuthConstant.HOME_PATH);
  return null;
}

