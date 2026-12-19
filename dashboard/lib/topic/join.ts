import { TopicJoinError } from "@/lib/topic/error";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class TopicJoin {
  static readonly REASONS: Record<string, string> = {
    "nalama:not_found": "One of these names is no longer in your list. Reload the page.",
    "nalama:same_topic": "Pick two different names.",
    "nalama:general": "General can't be joined with anything.",
    "nalama:different_kind": "A surgery can only be joined with a surgery, and a condition with a condition.",
  };

  static async join(db: Db, keepId: string, dropId: string): Promise<{ patients: number; files: number }> {
    const { data, error } = await db.rpc("join_topics", { p_keep: keepId, p_drop: dropId });
    if (error) {
      const reason = TopicJoin.REASONS[error.message];
      if (reason) throw new TopicJoinError(reason);
      SupabaseUtil.check(error);
    }
    const result = data as { patients: number; files: number };
    return { patients: result.patients, files: result.files };
  }
}
