import { PhoneConstant } from "@/lib/phone/constant";
import { PhoneBadRequestError, PhoneOffError, PhoneRefusedError } from "@/lib/phone/error";
import type { StaffCallResult } from "@/lib/phone/type";
import { FormUtil } from "@/lib/form/util";

export class PhoneFailure {
  static staff(error: unknown): StaffCallResult {
    if (error instanceof PhoneRefusedError) return { error: error.message, confirm: error.confirm ?? undefined };
    if (error instanceof PhoneOffError) return { error: PhoneConstant.MESSAGE.off };
    if (error instanceof PhoneBadRequestError) return { error: PhoneConstant.MESSAGE.badRequest };
    return { error: FormUtil.fail(error).error };
  }

  static response(error: unknown): Response {
    if (error instanceof PhoneBadRequestError) return PhoneFailure.json({ success: false, error: error.name, msg: PhoneConstant.MESSAGE.badRequest }, 400);
    if (error instanceof PhoneOffError) return PhoneFailure.json({ success: false, error: error.name, msg: PhoneConstant.MESSAGE.off }, 503);
    throw error;
  }

  static json(body: unknown, status = 200): Response {
    return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  }
}
