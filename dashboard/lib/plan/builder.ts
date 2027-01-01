import { PlanConstant } from "@/lib/plan/constant";
import type { PlanAnswer, PlanAnswerQuestion, PlanMaterial, PlanNote, PlanSaved, PlanSavedQuestion, PlanTopic } from "@/lib/plan/type";
import { PlanUtil } from "@/lib/plan/util";

export class PlanBuilder {
  static build(answer: PlanAnswer, material: PlanMaterial): PlanSaved {
    const { claim } = material;
    const edited = claim.kept.filter((row) => row.state !== "added");
    const takenNotes = new Set(edited.flatMap((row) => row.noteIds));
    const takenPassages = new Set(edited.flatMap((row) => (row.documentId && row.passage ? [`${row.documentId}|${row.passage}`] : [])));
    const takenTexts = new Set(claim.kept.map((row) => row.question.toLowerCase()));
    const topics = new Set<PlanTopic>(claim.kept.flatMap((row) => (row.topic ? [row.topic] : [])));
    const covered = new Set(takenNotes);
    const rows: PlanSavedQuestion[] = [];
    for (const item of answer.questions) {
      const row = PlanBuilder.row(item, material);
      if (!row) continue;
      row.note_ids.forEach((id) => covered.add(id));
      if (takenTexts.has(row.question.toLowerCase())) continue;
      if (row.note_ids.length > 0 && row.note_ids.every((id) => takenNotes.has(id))) continue;
      if (row.document_id && row.passage && takenPassages.has(`${row.document_id}|${row.passage}`)) continue;
      if (row.topic && topics.has(row.topic)) {
        if (row.source === "basic") continue;
        row.topic = null;
      }
      if (row.topic) topics.add(row.topic);
      takenTexts.add(row.question.toLowerCase());
      rows.push(row);
    }
    rows.push(...PlanBuilder.missed(claim.notes.filter((note) => !covered.has(note.id)), rows));
    for (const topic of PlanConstant.TOPICS) {
      if (!topics.has(topic)) rows.push({ question: PlanConstant.SAFETY[topic], source: "basic", topic, note_ids: [], document_id: null, page: null, passage: null });
    }
    const fixed = rows.filter((row) => row.source !== "document");
    const room = Math.max(0, PlanConstant.LIMIT - fixed.length - claim.kept.filter((row) => row.state !== "removed").length);
    const questions = [...fixed, ...rows.filter((row) => row.source === "document").slice(0, room)];
    questions.sort((a, b) => PlanConstant.ORDER.indexOf(a.source as (typeof PlanConstant.ORDER)[number]) - PlanConstant.ORDER.indexOf(b.source as (typeof PlanConstant.ORDER)[number]));
    return { model: PlanConstant.MODEL, prompt: PlanConstant.PROMPT, day: claim.day, left_out: material.leftOut, guides_searched: material.guidesSearched, questions };
  }

  static missed(notes: PlanNote[], rows: PlanSavedQuestion[]): PlanSavedQuestion[] {
    const summed = rows.some((row) => row.source === "last_call" && row.note_ids.length === 0);
    return notes
      .filter((note) => !(note.fromCall && summed))
      .map((note) => ({ question: PlanUtil.clean(note.text), source: note.fromCall ? "last_call" : "instruction", topic: null, note_ids: [note.id], document_id: null, page: null, passage: null }));
  }

  static row(item: PlanAnswerQuestion, material: PlanMaterial): PlanSavedQuestion | null {
    const { claim } = material;
    const question = PlanUtil.clean(item.question);
    if (!question) return null;
    const empty = { question, topic: item.topic, note_ids: [] as string[], document_id: null, page: null, passage: null };
    const notes = [...new Set(item.numbers)].flatMap((number) => (claim.notes[number - 1] ? [claim.notes[number - 1]] : []));
    if (item.source === "note") {
      if (notes.length === 0) return null;
      return { ...empty, source: notes.every((note) => note.fromCall) ? "last_call" : "instruction", note_ids: notes.map((note) => note.id) };
    }
    if (item.source === "last_call") {
      const fromCall = notes.filter((note) => note.fromCall);
      if (!claim.lastCall && fromCall.length === 0) return null;
      return { ...empty, source: "last_call", note_ids: fromCall.map((note) => note.id) };
    }
    if (item.source === "safety") return item.topic ? { ...empty, source: "basic" } : null;
    if (item.source === "file") {
      const file = material.files.find((entry) => item.numbers.includes(entry.number));
      return file ? { ...empty, source: "document", topic: null, document_id: file.documentId } : null;
    }
    const passage = material.passages.find((entry) => item.numbers.includes(entry.number));
    return passage ? { ...empty, source: "document", topic: null, document_id: passage.documentId, page: passage.page, passage: passage.content } : null;
  }
}
