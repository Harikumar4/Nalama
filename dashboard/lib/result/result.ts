import { InvalidInputError, NotAllowedError } from "@/lib/auth/error";
import { ResultConstant } from "@/lib/result/constant";
import { ResultFormat } from "@/lib/result/format";
import { ResultLabelRule } from "@/lib/result/label";
import type { CallResult, ResultCallRow, ResultFacts } from "@/lib/result/type";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class ResultService {
  static facts(row: ResultCallRow, safetyAnswered: number): ResultFacts {
    return {
      status: row.status,
      endReason: row.end_reason,
      answeredAt: row.answered_at,
      endedAt: row.ended_at,
      level: row.level,
      staffLevel: row.staff_level,
      staffName: row.staff_level ? (row.staffer ? ResultFormat.staffName(row.staffer.role, row.staffer.full_name) : "a former staff member") : null,
      ashaLevel: row.asha_level,
      reviewLevel: row.review_level,
      reviewStatus: row.review_status,
      reviewStartedAt: row.review_started_at,
      saidGoodbye: row.said_goodbye,
      safetyAnswered,
    };
  }

  static async forCalls(db: Db, rows: ResultCallRow[], lineOf: Map<string, number>, now: Date): Promise<Map<string, CallResult>> {
    const results = new Map<string, CallResult>();
    const finished = rows.filter((row) => row.answered_at && (row.status === "completed" || row.status === "failed"));
    if (finished.length === 0) return results;
    const ids = finished.map((row) => row.id);
    const [symptoms, safety, questions, notes, alerts] = await Promise.all([
      db.from("call_symptoms").select("call_id, position, symptom, level, reason, quote, quote_english, quote_found, turn_id").in("call_id", ids).order("position"),
      db.from("plan_questions").select("call_id, position, question, topic, answered").in("call_id", ids).order("position"),
      db.from("patient_questions").select("call_id, position, question, quote, turn_id").in("call_id", ids).order("position"),
      db.from("instructions").select("id, from_call_id, text, quote").in("from_call_id", ids).is("removed_at", null).order("created_at"),
      db.from("alerts").select("call_id, seen_at").in("call_id", ids),
    ]);
    for (const answer of [symptoms, safety, questions, notes, alerts]) SupabaseUtil.check(answer.error);
    const line = (turnId: string | null) => (turnId ? (lineOf.get(turnId) ?? null) : null);
    for (const row of finished) {
      const planned = (safety.data ?? []).filter((item) => item.call_id === row.id);
      const answered = planned.filter((item) => item.topic !== null && item.answered === true).map((item) => item.topic ?? "");
      const facts = ResultService.facts(row, answered.length);
      const label = ResultLabelRule.label(facts, now);
      if (!label) continue;
      const read = row.review_status === "ready";
      results.set(row.id, {
        facts,
        label,
        headline: row.level_reason,
        summary: row.summary,
        reasons: (symptoms.data ?? [])
          .filter((item) => item.call_id === row.id)
          .map((item, index) => ({ position: item.position ?? index + 1, problem: item.symptom, level: item.level, why: item.reason, quote: item.quote, quoteEnglish: item.quote_english, quoteFound: item.quote_found, line: line(item.turn_id) })),
        notAnswered: read ? ResultFormat.notAnswered(answered, planned) : [],
        questions: (questions.data ?? []).filter((item) => item.call_id === row.id).map((item) => ({ position: item.position, question: item.question, quote: item.quote, line: line(item.turn_id) })),
        notes: (notes.data ?? []).filter((item) => item.from_call_id === row.id).map((item) => ({ id: item.id, text: item.text, quote: item.quote })),
        unseen: (alerts.data ?? []).some((item) => item.call_id === row.id && item.seen_at === null),
        attempts: row.review_attempts,
      });
    }
    return results;
  }

  static async setLevel(db: Db, callId: string, level: string): Promise<void> {
    if (!ResultConstant.LEVELS.includes(level)) throw new InvalidInputError("level", ResultConstant.MESSAGE.level);
    const { data, error } = await db.rpc("set_call_level", { p_call_id: callId, p_level: level });
    if (error?.code === "42501") throw new NotAllowedError(ResultConstant.MESSAGE.blocked);
    SupabaseUtil.check(error);
    if (data !== true) throw new NotAllowedError(ResultConstant.MESSAGE.unknown);
  }

  static async markSeen(db: Db, callId: string): Promise<boolean> {
    const { data, error } = await db.rpc("mark_call_seen", { p_call_id: callId });
    SupabaseUtil.check(error);
    return data === true;
  }

  static async retryState(db: Db, callId: string): Promise<{ patientId: string; allowed: boolean } | null> {
    const { data, error } = await db.from("calls").select("patient_id, status, review_status, review_attempts, review_started_at").eq("id", callId).maybeSingle();
    SupabaseUtil.check(error);
    if (!data) return null;
    return { patientId: data.patient_id, allowed: ResultFormat.canRetry(data.status, data.review_status, data.review_attempts, data.review_started_at, new Date()) };
  }
}
