import { PhoneFailure } from "@/lib/phone/failure";
import { PatientPhoneService } from "@/lib/phone/patient";
import { PhoneUtil } from "@/lib/phone/util";

export class PhoneRoute {
  static async check(request: Request): Promise<Response> {
    try {
      const body = await PhoneUtil.body(request);
      const state = await PatientPhoneService.check(PhoneUtil.token(body.token), PhoneUtil.mode(body.mode));
      return PhoneFailure.json({ success: true, ...state });
    } catch (error) {
      return PhoneFailure.response(error);
    }
  }

  static async close(request: Request): Promise<Response> {
    try {
      const body = await PhoneUtil.body(request);
      await PatientPhoneService.check(PhoneUtil.token(body.token), "closing");
      return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return PhoneFailure.response(error);
    }
  }

  static async answer(request: Request): Promise<Response> {
    try {
      const body = await PhoneUtil.body(request);
      const result = await PatientPhoneService.answer(PhoneUtil.token(body.token), PhoneUtil.callId(body.callId));
      if (!result.answered) return PhoneFailure.json({ success: true, answered: false, reason: result.reason });
      return PhoneFailure.json({ success: true, answered: true, ...result.grant });
    } catch (error) {
      return PhoneFailure.response(error);
    }
  }

  static async rejoin(request: Request): Promise<Response> {
    try {
      const body = await PhoneUtil.body(request);
      const grant = await PatientPhoneService.rejoin(PhoneUtil.token(body.token), PhoneUtil.callId(body.callId));
      if (!grant) return PhoneFailure.json({ success: true, rejoin: false });
      return PhoneFailure.json({ success: true, rejoin: true, ...grant });
    } catch (error) {
      return PhoneFailure.response(error);
    }
  }

  static async decline(request: Request): Promise<Response> {
    try {
      const body = await PhoneUtil.body(request);
      const done = await PatientPhoneService.decline(PhoneUtil.token(body.token), PhoneUtil.callId(body.callId));
      return PhoneFailure.json({ success: true, done });
    } catch (error) {
      return PhoneFailure.response(error);
    }
  }

  static async hangUp(request: Request): Promise<Response> {
    try {
      const body = await PhoneUtil.body(request);
      const done = await PatientPhoneService.hangUp(PhoneUtil.token(body.token), PhoneUtil.callId(body.callId));
      return PhoneFailure.json({ success: true, done });
    } catch (error) {
      return PhoneFailure.response(error);
    }
  }
}
