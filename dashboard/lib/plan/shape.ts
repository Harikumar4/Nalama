import { PlanConstant } from "@/lib/plan/constant";
import { PlanAnswerError, PlanReplyError } from "@/lib/plan/error";
import type { PlanAnswer, PlanAnswerSource, PlanClaim, PlanKept, PlanState, PlanTopic } from "@/lib/plan/type";

type Fields = Record<string, unknown>;

export class PlanShape {
  static answer(value: unknown): PlanAnswer {
    if (typeof value !== "object" || value === null || !Array.isArray((value as Fields).questions)) throw new PlanAnswerError("the list is missing");
    return {
      questions: ((value as Fields).questions as unknown[]).map((entry) => {
        if (typeof entry !== "object" || entry === null) throw new PlanAnswerError("a question is not an object");
        const item = entry as Fields;
        if (typeof item.question !== "string") throw new PlanAnswerError("a question has no text");
        if (!PlanConstant.ANSWER_SOURCES.includes(item.source as PlanAnswerSource)) throw new PlanAnswerError("a source is unknown");
        return {
          question: item.question,
          source: item.source as PlanAnswerSource,
          numbers: Array.isArray(item.numbers) ? item.numbers.filter((value): value is number => Number.isInteger(value)) : [],
          topic: PlanConstant.TOPICS.includes(item.topic as PlanTopic) ? (item.topic as PlanTopic) : null,
        };
      }),
    };
  }

  static claim(value: unknown): PlanClaim {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new PlanReplyError("claim");
    const body = value as Fields;
    if (body.status === "refused") return { status: "refused" };
    const surgery = body.surgery as { id: string; name: string } | null;
    if (body.status !== "claimed" || typeof body.attempt !== "number" || typeof body.version !== "number" || typeof body.day !== "number" || typeof body.hospital_id !== "string" || !surgery) throw new PlanReplyError("claim");
    const last = body.last_call as { summary: string | null; problems: string[] } | null;
    return {
      status: "claimed",
      attempt: body.attempt,
      version: body.version,
      hospitalId: body.hospital_id,
      day: body.day,
      surgery,
      conditions: PlanShape.list<{ id: string; name: string }>(body.conditions),
      general: (body.general as { id: string } | null) ?? null,
      notes: PlanShape.list<Fields>(body.notes).map((note) => ({ id: String(note.id), scope: note.scope === "every_call" ? "every_call" : "next_call", text: String(note.text), fromCall: note.from_call === true })),
      lastCall: last ? { summary: last.summary ?? null, problems: PlanShape.list<string>(last.problems) } : null,
      files: PlanShape.list<Fields>(body.files).map((file) => ({ id: String(file.id), fileName: String(file.file_name), storagePath: String(file.storage_path), createdAt: String(file.created_at) })),
      guides: PlanShape.list<Fields>(body.guides).map((guide) => ({ id: String(guide.id), topicId: String(guide.topic_id), fileName: String(guide.file_name), createdAt: String(guide.created_at) })),
      kept: PlanShape.list<Fields>(body.kept).map((row): PlanKept => ({ question: String(row.question), topic: PlanConstant.TOPICS.includes(row.topic as PlanTopic) ? (row.topic as PlanTopic) : null, state: row.state as PlanState, noteIds: PlanShape.list<string>(row.note_ids), documentId: typeof row.document_id === "string" ? row.document_id : null, passage: typeof row.passage === "string" ? row.passage : null })),
    };
  }

  static list<T>(value: unknown): T[] {
    return Array.isArray(value) ? (value as T[]) : [];
  }
}
