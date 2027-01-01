import type { DocumentItem, FileKind } from "@/lib/document/type";

export type GuidePage = { page: number | null; wrapped: boolean; lines: string[] };

export type GuidePassage = { page: number | null; heading: string; content: string };

export type GuideSavedPassage = { page: number | null; content: string; embedding: number[] };

export type GuideClaim = { status: "refused" } | { status: "claimed"; attempt: number; hospitalId: string; fileName: string; storagePath: string; kind: FileKind };

export type GuideIndexStatus = "ready" | "failed" | "refused";

export type GuideState = "ready" | "processing" | "stuck" | "failed";

export type GuideFound = { chunkId: string; documentId: string; topicId: string; fileName: string; page: number | null; content: string; distance: number };

export type GuideTopic = { id: string; name: string };

export type GuideSearchInput = {
  hospitalId: string;
  surgery: GuideTopic;
  conditions: GuideTopic[];
  general: { id: string } | null;
  files: DocumentItem[];
  day: number;
  problems: string[];
};

export type GuideSearchPlan = { topicId: string; limit: number; texts: string[] };

export type GuideResult = { ok?: boolean; error?: string };
