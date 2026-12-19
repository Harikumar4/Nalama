import type { Language } from "@/lib/auth/type";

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
};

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
