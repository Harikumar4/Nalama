import type { ReviewConstant } from "@/lib/review/constant";

export type ReviewLevel = (typeof ReviewConstant.LEVELS)[number];

export type ReviewTopic = (typeof ReviewConstant.TOPICS)[number];

export type ReviewStatus = "ready" | "failed" | "skipped" | "refused";

export type ReviewCall = { language: string | null; end_reason: string | null; days_since_discharge: number; surgery: string; conditions: string[] };

export type ReviewLine = { position: number; speaker: "asha" | "patient"; text: string };

export type ReviewPlanned = { position: number; question: string };

export type ReviewPlannedAnswer = { position: number; answered: boolean };

export type ReviewClaim = { status: "skipped" } | { status: "refused" } | { status: "claimed"; attempt: number; call: ReviewCall; lines: ReviewLine[]; questions: ReviewPlanned[] };

export type ReviewAnswerProblem = { symptom: string; level: ReviewLevel; reason: string; line: number; quote: string; quote_english: string | null; ask_next: string | null };

export type ReviewAnswerQuestion = { question: string; line: number; quote: string };

export type ReviewAnswer = {
  problems: ReviewAnswerProblem[];
  safety: Record<ReviewTopic, boolean>;
  patient_questions: ReviewAnswerQuestion[];
  planned: ReviewPlannedAnswer[];
  said_goodbye: boolean;
  headline: string;
  summary: string;
};

export type ReviewProblem = { position: number; symptom: string; level: ReviewLevel; reason: string; line: number | null; quote: string; quote_english: string | null; quote_found: boolean; ask_next: string | null };

export type ReviewQuestion = { position: number; question: string; line: number | null; quote: string };

export type ReviewResult = {
  model: string;
  prompt: string;
  level: ReviewLevel;
  headline: string;
  summary: string;
  said_goodbye: boolean;
  problems: ReviewProblem[];
  safety: { topic: ReviewTopic; answered: boolean }[];
  patient_questions: ReviewQuestion[];
  planned?: ReviewPlannedAnswer[];
};
