import type { PostgrestError } from "@supabase/supabase-js";
import { NotAllowedError } from "@/lib/auth/error";
import type { SessionStaff } from "@/lib/auth/type";
import { PatientAccess } from "@/lib/patient/access";
import { PatientFormat } from "@/lib/patient/format";
import { PatientService } from "@/lib/patient/patient";
import { ResultService } from "@/lib/result/result";
import type { CallResult } from "@/lib/result/type";
import { ScheduleConstant } from "@/lib/schedule/constant";
import { CallChangeError } from "@/lib/schedule/error";
import { CallRules } from "@/lib/schedule/rules";
import type { CallExpectation, CallItem, PatientCalls, ReplyTiming, TranscriptLine } from "@/lib/schedule/type";
import type { Db, Row } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class CallService {
  static async forPatient(db: Db, patientId: string, now: Date, withResult = false): Promise<PatientCalls> {
    const { data, error } = await db
      .from("calls")
      .select(
        "id, status, trigger, language, scheduled_at, changed_at, created_at, created_by, changed_by, answered_at, ended_at, end_reason, started_by, level, level_reason, summary, asha_level, review_level, staff_level, said_goodbye, review_status, review_started_at, review_attempts, staffer:staff!calls_staff_level_by_same_hospital_fk(full_name, role), starter:staff!calls_started_by_same_hospital_fk(full_name), creator:staff!calls_created_by_same_hospital_fk(full_name), changer:staff!calls_changed_by_same_hospital_fk(full_name)",
      )
      .eq("patient_id", patientId)
      .order("scheduled_at");
    SupabaseUtil.check(error);
    const ids = (data ?? []).filter((row) => row.status !== "scheduled").map((row) => row.id);
    const transcript = await CallService.transcript(db, ids);
    const results = withResult ? await ResultService.forCalls(db, data ?? [], transcript.lineOf, now) : new Map<string, CallResult>();
    const result: PatientCalls = { upcoming: [], notMade: [], history: [] };
    for (const row of data ?? []) {
      if (row.status === "cancelled" && row.trigger !== "call_now") continue;
      if (row.status !== "scheduled") {
        result.history.push({
          id: row.id,
          scheduledAt: row.scheduled_at,
          status: row.status,
          trigger: row.trigger,
          language: row.language,
          startedAt: row.created_at,
          answeredAt: row.answered_at,
          endedAt: row.ended_at,
          endReason: row.end_reason,
          startedByName: row.starter?.full_name ?? null,
          hasStarter: row.started_by !== null,
          lines: transcript.lines.get(row.id) ?? [],
          timings: transcript.timings.get(row.id) ?? [],
          result: results.get(row.id) ?? null,
        });
        continue;
      }
      const item: CallItem = {
        id: row.id,
        scheduledAt: row.scheduled_at,
        changedAt: row.changed_at,
        createdAt: row.created_at,
        createdByName: row.creator?.full_name ?? null,
        changedByName: row.changer?.full_name ?? null,
        hasCreator: row.created_by !== null,
        hasChanger: row.changed_by !== null,
      };
      if (new Date(row.scheduled_at).getTime() > now.getTime()) result.upcoming.push(item);
      else result.notMade.push(item);
    }
    result.history.reverse();
    return result;
  }

  static async transcript(db: Db, callIds: string[]): Promise<{ lines: Map<string, TranscriptLine[]>; timings: Map<string, ReplyTiming[]>; lineOf: Map<string, number> }> {
    const lines = new Map<string, TranscriptLine[]>();
    const timings = new Map<string, ReplyTiming[]>();
    const lineOf = new Map<string, number>();
    if (callIds.length === 0) return { lines, timings, lineOf };
    const positions = new Map<string, { callId: string; position: number }>();
    for (let from = 0; ; from += ScheduleConstant.PAGE_ROWS) {
      const turns = await db
        .from("transcript_turns")
        .select("id, call_id, position, speaker, text, said_at")
        .in("call_id", callIds)
        .order("call_id")
        .order("position")
        .range(from, from + ScheduleConstant.PAGE_ROWS - 1);
      SupabaseUtil.check(turns.error);
      for (const turn of turns.data ?? []) {
        positions.set(turn.id, { callId: turn.call_id, position: turn.position });
        lineOf.set(turn.id, turn.position);
        lines.set(turn.call_id, [...(lines.get(turn.call_id) ?? []), { position: turn.position, speaker: turn.speaker, text: turn.text, saidAt: turn.said_at }]);
      }
      if ((turns.data?.length ?? 0) < ScheduleConstant.PAGE_ROWS) break;
    }
    for (let from = 0; ; from += ScheduleConstant.PAGE_ROWS) {
      const rows = await db
        .from("reply_timings")
        .select("call_id, turn_id, end_of_speech_ms, stt_ms, llm_first_word_ms, tts_first_sound_ms, total_ms")
        .in("call_id", callIds)
        .order("call_id")
        .order("turn_id")
        .range(from, from + ScheduleConstant.PAGE_ROWS - 1);
      SupabaseUtil.check(rows.error);
      for (const row of rows.data ?? []) {
        const at = positions.get(row.turn_id);
        if (!at) continue;
        timings.set(row.call_id, [...(timings.get(row.call_id) ?? []), { position: at.position, endOfSpeechMs: row.end_of_speech_ms, sttMs: row.stt_ms, llmFirstWordMs: row.llm_first_word_ms, ttsFirstSoundMs: row.tts_first_sound_ms, totalMs: row.total_ms }]);
      }
      if ((rows.data?.length ?? 0) < ScheduleConstant.PAGE_ROWS) break;
    }
    return { lines, timings, lineOf };
  }

  static async add(db: Db, staff: SessionStaff, hospital: Row<"hospitals">, patientId: string, whenText: string, now = new Date()): Promise<void> {
    await CallService.requireCarer(db, staff, patientId);
    const when = CallRules.check(whenText, hospital, now);
    await CallService.requireFree(db, patientId, when, null);
    const { data, error } = await db
      .from("calls")
      .insert({ hospital_id: hospital.id, patient_id: patientId, trigger: "schedule", scheduled_at: when.toISOString() })
      .select("id");
    CallService.check(error);
    if (!data?.length) throw new NotAllowedError(ScheduleConstant.MESSAGE.blocked);
  }

  static async move(db: Db, staff: SessionStaff, hospital: Row<"hospitals">, callId: string, expected: CallExpectation, whenText: string, now = new Date()): Promise<void> {
    const call = await CallService.find(db, callId);
    await CallService.requireCarer(db, staff, call.patient_id);
    const when = CallRules.check(whenText, hospital, now);
    if (when.getTime() === new Date(expected.scheduledAt).getTime()) throw new CallChangeError(ScheduleConstant.MESSAGE.sameTime, "when");
    await CallService.requireFree(db, call.patient_id, when, callId);
    const { data, error } = await CallService.guard(db.from("calls").update({ scheduled_at: when.toISOString() }), callId, expected).select("id");
    CallService.check(error);
    if (!data?.length) await CallService.explain(db, callId);
  }

  static async cancel(db: Db, staff: SessionStaff, callId: string, expected: CallExpectation): Promise<void> {
    const call = await CallService.find(db, callId);
    await CallService.requireCarer(db, staff, call.patient_id);
    const { data, error } = await CallService.guard(db.from("calls").update({ status: "cancelled" }), callId, expected).select("id");
    CallService.check(error);
    if (!data?.length) await CallService.explain(db, callId);
  }

  static guard<T extends { eq(column: string, value: string): T; is(column: string, value: null): T }>(query: T, callId: string, expected: CallExpectation): T {
    const matched = query.eq("id", callId).eq("status", "scheduled").eq("scheduled_at", expected.scheduledAt);
    return expected.changedAt === null ? matched.is("changed_at", null) : matched.eq("changed_at", expected.changedAt);
  }

  static async find(db: Db, callId: string): Promise<{ patient_id: string }> {
    const { data, error } = await db.from("calls").select("patient_id").eq("id", callId).maybeSingle();
    SupabaseUtil.check(error);
    if (!data) throw new CallChangeError(ScheduleConstant.MESSAGE.unknown);
    return data;
  }

  static async requireCarer(db: Db, staff: SessionStaff, patientId: string): Promise<void> {
    const patient = await PatientService.get(db, patientId);
    if (!PatientAccess.canEdit(staff, patient)) throw new NotAllowedError(ScheduleConstant.MESSAGE.notAttached);
  }

  static async requireFree(db: Db, patientId: string, when: Date, ignoreId: string | null): Promise<void> {
    let query = db.from("calls").select("id").eq("patient_id", patientId).eq("status", "scheduled").eq("scheduled_at", when.toISOString());
    if (ignoreId) query = query.neq("id", ignoreId);
    const { data, error } = await query;
    SupabaseUtil.check(error);
    if (data?.length) throw new CallChangeError(ScheduleConstant.MESSAGE.double, "when");
  }

  static async explain(db: Db, callId: string): Promise<never> {
    const { data, error } = await db
      .from("calls")
      .select("status, scheduled_at, changer:staff!calls_changed_by_same_hospital_fk(full_name)")
      .eq("id", callId)
      .maybeSingle();
    SupabaseUtil.check(error);
    if (!data) throw new CallChangeError(ScheduleConstant.MESSAGE.unknown);
    if (data.status !== "scheduled") throw new CallChangeError(ScheduleConstant.MESSAGE.gone);
    const who = data.changer?.full_name ?? "Someone";
    throw new CallChangeError(`${who} moved this call to ${PatientFormat.callTime(data.scheduled_at)} while you had the page open. Nothing was changed. Reload the page to see it.`);
  }

  static check(error: PostgrestError | null): void {
    if (!error) return;
    if (error.code === "23505") throw new CallChangeError(ScheduleConstant.MESSAGE.double, "when");
    if (error.message === "nalama:call_in_past") throw new CallChangeError(ScheduleConstant.MESSAGE.past, "when");
    if (error.message === "nalama:outside_hours") throw new CallChangeError(ScheduleConstant.MESSAGE.hours, "when");
    if (error.code === "42501") throw new NotAllowedError(ScheduleConstant.MESSAGE.blocked);
    SupabaseUtil.check(error);
  }
}
