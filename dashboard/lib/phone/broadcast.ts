import { PhoneConstant } from "@/lib/phone/constant";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { SupabaseUtil } from "@/lib/supabase/util";

export class RingBroadcast {
  static async wake(channel: string): Promise<void> {
    const base = SupabaseUtil.requireEnv(SupabaseConstant.ENV_URL);
    const key = SupabaseUtil.requireEnv(SupabaseConstant.ENV_SECRET_KEY);
    try {
      const response = await fetch(`${base}${PhoneConstant.REALTIME_PATH}`, {
        method: "POST",
        headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [{ topic: channel, event: PhoneConstant.RING_EVENT, payload: {}, private: false }] }),
      });
      if (!response.ok) console.error("[RingBroadcast.wake] wake-up refused | status=%s", response.status);
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      console.error("[RingBroadcast.wake] wake-up not sent | reason=%s", error.message);
    }
  }
}
