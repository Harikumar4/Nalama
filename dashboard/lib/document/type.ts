import type { DocumentConstant } from "@/lib/document/constant";
import type { GuideState } from "@/lib/guide/type";

export type FileKind = (typeof DocumentConstant.EXTENSIONS)[number];

export type UploadTarget = { kind: "hospital" } | { kind: "patient"; patientId: string };

export type TopicPick = { topicId: string } | { newKind: "surgery" | "condition"; newName: string };

export type DocumentItem = { id: string; fileName: string; createdAt: string; uploaderName: string | null; topicId: string | null; guide: GuideState };

export type TopicFiles = { id: string; kind: string; name: string; files: DocumentItem[]; patients: number };

export type PrepareResult = { path?: string; error?: string };

export type DocumentResult = { ok?: boolean; error?: string; url?: string };

export type FileSelection = {
  surgery: { name: string; files: DocumentItem[]; usingGeneral: boolean };
  basicOnly: boolean;
  conditions: { name: string; files: DocumentItem[] }[];
};
