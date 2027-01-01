export type ResultFacts = {
  status: string;
  endReason: string | null;
  answeredAt: string | null;
  endedAt: string | null;
  level: string | null;
  staffLevel: string | null;
  staffName: string | null;
  ashaLevel: string | null;
  reviewLevel: string | null;
  reviewStatus: string;
  reviewStartedAt: string | null;
  saidGoodbye: boolean | null;
  safetyAnswered: number;
};

export type ResultKind = "red" | "yellow" | "green" | "checks_incomplete" | "not_complete" | "reading" | "not_ready";

export type ResultLabel = { kind: ResultKind; text: string; tags: string[] };

export type ResultReason = { position: number; problem: string; level: string; why: string; quote: string | null; quoteEnglish: string | null; quoteFound: boolean; line: number | null };

export type ResultQuestion = { position: number; question: string; quote: string | null; line: number | null };

export type ResultPlanned = { topic: string | null; question: string; answered: boolean | null };

export type ResultNote = { id: string; text: string; quote: string | null };

export type CallResult = {
  facts: ResultFacts;
  label: ResultLabel;
  headline: string | null;
  summary: string | null;
  reasons: ResultReason[];
  notAnswered: string[];
  questions: ResultQuestion[];
  notes: ResultNote[];
  unseen: boolean;
  attempts: number;
};

export type ResultCallRow = {
  id: string;
  status: string;
  end_reason: string | null;
  answered_at: string | null;
  ended_at: string | null;
  level: string | null;
  level_reason: string | null;
  summary: string | null;
  asha_level: string | null;
  review_level: string | null;
  staff_level: string | null;
  said_goodbye: boolean | null;
  review_status: string;
  review_started_at: string | null;
  review_attempts: number;
  staffer: { full_name: string; role: string } | null;
};
