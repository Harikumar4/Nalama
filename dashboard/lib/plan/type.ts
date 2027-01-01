import type { PlanConstant } from "@/lib/plan/constant";

export type PlanStatus = "waiting" | "writing" | "ready" | "failed";

export type PlanSource = "basic" | "instruction" | "last_call" | "document" | "staff";

export type PlanState = "written" | "added" | "changed" | "removed";

export type PlanTopic = (typeof PlanConstant.TOPICS)[number];

export type PlanQuestion = { id: string; position: number; question: string; source: PlanSource; topic: string | null; fileName: string | null; page: number | null; passage: string | null; state: PlanState; original: string | null };

export type PlanView = { status: PlanStatus; stuck: boolean; questions: PlanQuestion[]; removed: PlanQuestion[]; long: boolean; leftOut: boolean; guidesSearched: boolean; day: number | null };

export type PlanResult = { ok?: boolean; error?: string };

export type PlanRunStatus = "ready" | "failed" | "refused";

export type PlanNote = { id: string; scope: "next_call" | "every_call"; text: string; fromCall: boolean };

export type PlanFile = { id: string; fileName: string; storagePath: string; createdAt: string };

export type PlanGuide = { id: string; topicId: string; fileName: string; createdAt: string };

export type PlanKept = { question: string; topic: PlanTopic | null; state: PlanState; noteIds: string[]; documentId: string | null; passage: string | null };

export type PlanTopicRef = { id: string; name: string };

export type PlanClaimed = {
  status: "claimed"; attempt: number; version: number; hospitalId: string; day: number; surgery: PlanTopicRef;
  conditions: PlanTopicRef[]; general: { id: string } | null; notes: PlanNote[]; lastCall: { summary: string | null; problems: string[] } | null; files: PlanFile[]; guides: PlanGuide[]; kept: PlanKept[];
};

export type PlanClaim = { status: "refused" } | PlanClaimed;

export type PlanOwnFile = { number: number; documentId: string; fileName: string; text: string };

export type PlanPassage = { number: number; documentId: string; fileName: string; page: number | null; content: string };

export type PlanMaterial = { claim: PlanClaimed; files: PlanOwnFile[]; passages: PlanPassage[]; leftOut: boolean; guidesSearched: boolean };

export type PlanAnswerSource = "note" | "last_call" | "safety" | "file" | "passage";

export type PlanAnswerQuestion = { question: string; source: PlanAnswerSource; numbers: number[]; topic: PlanTopic | null };

export type PlanAnswer = { questions: PlanAnswerQuestion[] };

export type PlanSavedQuestion = { question: string; source: PlanSource; topic: PlanTopic | null; note_ids: string[]; document_id: string | null; page: number | null; passage: string | null };

export type PlanSaved = { model: string; prompt: string; day: number; left_out: boolean; guides_searched: boolean; questions: PlanSavedQuestion[] };
