import type { Language } from "@/lib/auth/type";
import type { ResultLabel } from "@/lib/result/type";

export type ImportField = { key: FieldKey; label: string; required: boolean; aliases: string[] };

export type FieldKey =
  | "fullName"
  | "phone"
  | "surgeryName"
  | "dischargeDate"
  | "doctorName"
  | "nurseName"
  | "language"
  | "surgeryDate"
  | "age"
  | "gender"
  | "medicines"
  | "hospitalPatientNo"
  | "conditions"
  | "notes";

export type ParsedSheet = {
  fileName: string;
  sheetName: string;
  sheetNames: string[];
  headers: string[];
  rows: SheetRow[];
  skippedLines: number;
};

export type SheetRow = { row: number; cells: string[] };

export type Mapping = Partial<Record<FieldKey, number | null>>;

export type PatientDraft = {
  fullName: string;
  phone: string;
  surgeryName: string;
  dischargeDate: string;
  surgeryDate: string | null;
  doctorName: string | null;
  nurseName: string | null;
  language: Language | null;
  age: number | null;
  gender: string | null;
  medicines: string | null;
  hospitalPatientNo: string | null;
  conditionNames: string[];
  notes: string | null;
};

export type PreviewRow = {
  row: number;
  status: "ready" | "update" | "bad";
  reason: string | null;
  warnings: string[];
  draft: PatientDraft | null;
  doctorId: string | null;
  nurseId: string | null;
};

export type TopicChoice = { name: string; kind: "surgery" | "condition"; topicId: string | "new" };

export type ImportPreview = {
  rows: PreviewRow[];
  unknownTopics: { name: string; kind: "surgery" | "condition" }[];
  topics: { id: string; kind: string; name: string }[];
};

export type ImportResult = { added: number; updated: number; skipped: number };

export type PatientListItem = {
  id: string;
  fullName: string;
  phone: string;
  surgeryName: string;
  dischargeDate: string;
  doctorName: string | null;
  nurseName: string | null;
  doctorId: string | null;
  nurseId: string | null;
  language: Language | null;
  nextCall: string | null;
  result: ResultLabel | null;
  unseenSince: string | null;
};

export type ListedCall = {
  id: string;
  status: string;
  end_reason: string | null;
  answered_at: string | null;
  ended_at: string | null;
  level: string | null;
  staff_level: string | null;
  staff_name: string | null;
  asha_level: string | null;
  review_level: string | null;
  review_status: string;
  review_started_at: string | null;
  said_goodbye: boolean | null;
  safety_answered: number;
  unseen: boolean;
};

export type ListedPatient = { patient_id: string; rank: number; call: ListedCall | null };

export type Listed = { total: number; items: ListedPatient[] };

export type PatientPage = { items: PatientListItem[]; total: number; page: number; pages: number };

export type StaffOption = { id: string; fullName: string; role: string };

export type TopicOption = { id: string; kind: string; name: string };

export type PatientRecord = {
  id: string;
  hospital_id: string;
  full_name: string;
  phone: string;
  surgery_id: string;
  discharge_date: string;
  surgery_date: string | null;
  language: string | null;
  doctor_id: string | null;
  nurse_id: string | null;
  age: number | null;
  gender: string | null;
  medicines: string | null;
  hospital_patient_no: string | null;
  created_at: string;
  updated_at: string;
};

export type PatientDetail = {
  patient: PatientRecord;
  surgeryName: string;
  conditionNames: string[];
  doctorName: string | null;
  nurseName: string | null;
};
