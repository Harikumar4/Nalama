import { PatientUtil } from "@/lib/patient/util";
import type { Json } from "@/lib/supabase/database";
import { PhoneConstant } from "@/lib/phone/constant";
import { PhoneBadRequestError, PhoneOffError, PhoneReplyError } from "@/lib/phone/error";
import type { LiveCallInfo, PhoneAnswer, PhoneCheck, PhoneMode } from "@/lib/phone/type";

export class PhoneUtil {
  static record(value: Json | undefined, what: string): { [key: string]: Json | undefined } {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new PhoneReplyError(what);
    return value;
  }

  static text(value: Json | undefined, what: string): string {
    if (typeof value !== "string") throw new PhoneReplyError(what);
    return value;
  }

  static maybeText(value: Json | undefined): string | null {
    return typeof value === "string" ? value : null;
  }

  static number(value: Json | undefined, what: string): number {
    if (typeof value !== "number") throw new PhoneReplyError(what);
    return value;
  }

  static check(value: Json): PhoneCheck {
    const reply = PhoneUtil.record(value, "check");
    if (reply.found !== true) return { found: false };
    const call = reply.call === null || reply.call === undefined ? null : PhoneUtil.record(reply.call, "call");
    return {
      found: true,
      hospital: PhoneUtil.text(reply.hospital, "hospital name"),
      channel: PhoneUtil.text(reply.channel, "channel"),
      call: call
        ? { id: PhoneUtil.text(call.id, "call id"), status: PhoneUtil.text(call.status, "status"), secondsLeft: PhoneUtil.number(call.seconds_left, "countdown"), joined: call.joined === true }
        : null,
    };
  }

  static answer(value: Json): PhoneAnswer {
    const reply = PhoneUtil.record(value, "answer");
    if (reply.answered === true) return { answered: true, callId: PhoneUtil.text(reply.call_id, "call id"), language: PhoneUtil.text(reply.language, "language") };
    return { answered: false, reason: reply.reason === "answered_elsewhere" ? "answered_elsewhere" : "ended" };
  }

  static live(value: Json | null): LiveCallInfo | null {
    if (value === null) return null;
    const reply = PhoneUtil.record(value, "status");
    const call = reply.call === null || reply.call === undefined ? null : PhoneUtil.record(reply.call, "call");
    return {
      pageOpen: reply.page_open === true,
      call: call
        ? {
            id: PhoneUtil.text(call.id, "call id"),
            status: PhoneUtil.text(call.status, "status"),
            startedAt: PhoneUtil.text(call.started_at, "start time"),
            answeredAt: PhoneUtil.maybeText(call.answered_at),
            endedAt: PhoneUtil.maybeText(call.ended_at),
            endReason: PhoneUtil.maybeText(call.end_reason),
            serverNow: PhoneUtil.text(call.server_now, "server time"),
          }
        : null,
    };
  }

  static token(value: unknown): string {
    if (typeof value !== "string" || value.length === 0 || value.length > PhoneConstant.TOKEN_MAX) throw new PhoneBadRequestError("token");
    return value;
  }

  static patientId(value: string): string {
    if (!PatientUtil.isId(value)) throw new PhoneBadRequestError("patient id");
    return value;
  }

  static origin(list: { get(name: string): string | null }): string {
    const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
    const protocol = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return `${protocol}://${host}`;
  }

  static mode(value: unknown): PhoneMode {
    if (value === "open" || value === "closing" || value === "peek") return value;
    throw new PhoneBadRequestError("mode");
  }

  static requireOn(): void {
    if (!PhoneConstant.enabled()) throw new PhoneOffError();
  }

  static callId(value: unknown): string {
    if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new PhoneBadRequestError("call id");
    return value;
  }

  static async body(request: Request): Promise<Record<string, unknown>> {
    const text = await request.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      if (error instanceof SyntaxError) throw new PhoneBadRequestError("body");
      throw error;
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new PhoneBadRequestError("body");
    return parsed as Record<string, unknown>;
  }

  static firstName(fullName: string): string {
    return fullName.trim().split(/\s+/)[0] ?? fullName;
  }

  static elapsedSeconds(from: string, skewMs: number): number {
    return Math.max(0, Math.floor((Date.now() + skewMs - new Date(from).getTime()) / 1000));
  }

  static skew(serverNow: string): number {
    return new Date(serverNow).getTime() - Date.now();
  }
}
