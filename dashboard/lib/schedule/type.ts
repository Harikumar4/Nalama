import type { CallResult } from "@/lib/result/type";

export type CallItem = {
  id: string;
  scheduledAt: string;
  changedAt: string | null;
  createdAt: string;
  createdByName: string | null;
  changedByName: string | null;
  hasCreator: boolean;
  hasChanger: boolean;
};

export type TranscriptLine = { position: number; speaker: string; text: string; saidAt: string };

export type ReplyTiming = { position: number; endOfSpeechMs: number | null; sttMs: number | null; llmFirstWordMs: number | null; ttsFirstSoundMs: number | null; totalMs: number | null };

export type HistoryItem = {
  id: string;
  scheduledAt: string;
  status: string;
  trigger: string;
  language: string | null;
  startedAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  startedByName: string | null;
  hasStarter: boolean;
  lines: TranscriptLine[];
  timings: ReplyTiming[];
  result: CallResult | null;
};

export type PatientCalls = { upcoming: CallItem[]; notMade: CallItem[]; history: HistoryItem[] };

export type CallExpectation = { scheduledAt: string; changedAt: string | null };
