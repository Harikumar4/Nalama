import { ReviewShape } from "@/lib/review/shape";
import type { ReviewClaim, ReviewResult } from "@/lib/review/type";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class ReviewStore {
  constructor(private readonly db: Db) {}

  static admin(): ReviewStore {
    return new ReviewStore(SupabaseAdmin.client());
  }

  async claim(callId: string): Promise<ReviewClaim> {
    const { data, error } = await this.db.rpc("claim_review", { p_call_id: callId });
    SupabaseUtil.check(error);
    return ReviewShape.claim(data);
  }

  async save(callId: string, attempt: number, result: ReviewResult): Promise<boolean> {
    const { data, error } = await this.db.rpc("save_review", { p_call_id: callId, p_attempt: attempt, p_result: result });
    SupabaseUtil.check(error);
    return data === true;
  }

  async fail(callId: string, attempt: number): Promise<boolean> {
    const { data, error } = await this.db.rpc("fail_review", { p_call_id: callId, p_attempt: attempt });
    SupabaseUtil.check(error);
    return data === true;
  }
}
