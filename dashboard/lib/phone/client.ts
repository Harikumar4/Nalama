import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PhoneConstant } from "@/lib/phone/constant";
import type { PhoneCheck, PhoneGrant, PhoneMode } from "@/lib/phone/type";

export class PhoneApiError extends Error {
  readonly status: number;

  constructor(reason: string, status = 0) {
    super(reason);
    this.name = "PhoneApiError";
    this.status = status;
  }
}

export class PhoneApi {
  static async post(action: string, body: Record<string, string>, timeoutMs = PhoneConstant.REQUEST_TIMEOUT_MS): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await fetch(`${PhoneConstant.API_PATH}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (error instanceof TypeError || (error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError"))) {
        throw new PhoneApiError(error.name);
      }
      throw error;
    }
    if (!response.ok) throw new PhoneApiError(`status ${response.status}`, response.status);
    const reply: unknown = await response.json();
    if (typeof reply !== "object" || reply === null) throw new PhoneApiError("reply");
    return reply as Record<string, unknown>;
  }

  static async check(token: string, mode: PhoneMode): Promise<PhoneCheck> {
    const reply = await PhoneApi.post("check", { token, mode });
    return reply as unknown as PhoneCheck;
  }

  static async answer(token: string, callId: string): Promise<{ answered: true; grant: PhoneGrant } | { answered: false; reason: "answered_elsewhere" | "ended" }> {
    const reply = await PhoneApi.post("answer", { token, callId });
    if (reply.answered === true) return { answered: true, grant: { url: String(reply.url), token: String(reply.token), room: String(reply.room) } };
    return { answered: false, reason: reply.reason === "answered_elsewhere" ? "answered_elsewhere" : "ended" };
  }

  static async rejoin(token: string, callId: string): Promise<PhoneGrant | null> {
    const reply = await PhoneApi.post("rejoin", { token, callId });
    if (reply.rejoin !== true) return null;
    return { url: String(reply.url), token: String(reply.token), room: String(reply.room) };
  }

  static async decline(token: string, callId: string): Promise<void> {
    await PhoneApi.post("decline", { token, callId });
  }

  static async hangUp(token: string, callId: string): Promise<void> {
    await PhoneApi.post("end", { token, callId }, PhoneConstant.HANG_UP_TIMEOUT_MS);
  }

  static close(token: string): void {
    navigator.sendBeacon(`${PhoneConstant.API_PATH}/close`, JSON.stringify({ token }));
  }
}

export class PhoneLog {
  static warn(what: string, error: unknown): void {
    const reason = error instanceof Error ? error.name : "unknown";
    console.warn("[phone] %s | reason=%s", what, reason);
  }
}

export class PhoneRealtime {
  static client: SupabaseClient | null = null;

  static join(channel: string, onWake: () => void): () => void {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return () => undefined;
    PhoneRealtime.client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const client = PhoneRealtime.client;
    const room = client.channel(channel).on("broadcast", { event: PhoneConstant.RING_EVENT }, onWake).subscribe();
    return () => void client.removeChannel(room);
  }
}
