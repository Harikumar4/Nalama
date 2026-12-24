import type { ImportField } from "@/lib/patient/type";
import type { ResultKind } from "@/lib/result/type";

export class PatientConstant {
  static readonly FIELDS: ImportField[] = [
    { key: "fullName", label: "Patient name", required: true, aliases: ["name", "patient name", "patient", "full name", "pt name", "pt", "name of patient", "name of the patient", "பெயர்", "நோயாளி பெயர்", "நோயாளியின் பெயர்"] },
    { key: "phone", label: "Phone number", required: true, aliases: ["phone", "mobile", "mobile no", "mob no", "mob", "mobile number", "phone number", "phone no", "contact", "contact no", "contact number", "cell", "cell no", "whatsapp", "ph", "ph no", "tel", "telephone", "தொலைபேசி", "தொலைபேசி எண்", "கைபேசி", "கைபேசி எண்", "அலைபேசி", "அலைபேசி எண்", "மொபைல்", "மொபைல் எண்"] },
    { key: "surgeryName", label: "Surgery", required: true, aliases: ["surgery", "procedure", "operation", "surgery name", "procedure name", "op", "operation name", "name of surgery", "name of procedure", "surgery done", "procedure done", "proc", "அறுவை சிகிச்சை", "அறுவைசிகிச்சை", "சிகிச்சை"] },
    { key: "dischargeDate", label: "Discharge date", required: true, aliases: ["discharge date", "discharge", "dod", "date of discharge", "discharged on", "discharged", "disch date", "discharge dt", "வெளியேற்ற தேதி", "டிஸ்சார்ஜ் தேதி", "டிஸ்சார்ஜ்", "வெளியேறிய தேதி"] },
    { key: "doctorName", label: "Doctor", required: false, aliases: ["doctor", "surgeon", "consultant", "dr", "doctor name", "treating doctor", "physician", "consultant name", "surgeon name", "dr name", "மருத்துவர்", "டாக்டர்", "மருத்துவர் பெயர்"] },
    { key: "nurseName", label: "Nurse", required: false, aliases: ["nurse", "nurse name", "staff nurse", "staff nurse i/c", "nurse i/c", "nurse in charge", "ward nurse", "sister", "nursing staff", "செவிலியர்", "நர்ஸ்"] },
    { key: "language", label: "Call language", required: false, aliases: ["language", "call language", "preferred language", "lang", "mother tongue", "மொழி"] },
    { key: "surgeryDate", label: "Surgery date", required: false, aliases: ["surgery date", "date of surgery", "dos", "operation date", "procedure date", "operated on", "date of operation", "surgery dt", "op date", "அறுவை சிகிச்சை தேதி"] },
    { key: "age", label: "Age", required: false, aliases: ["age", "age years", "age yrs", "yrs", "years", "வயது"] },
    { key: "gender", label: "Gender", required: false, aliases: ["gender", "sex", "m/f", "பாலினம்"] },
    { key: "medicines", label: "Medicines", required: false, aliases: ["medicines", "medicine", "medications", "medication", "drugs", "prescription", "meds", "rx", "rx on discharge", "discharge medicines", "discharge medication", "discharge meds", "tablets", "மருந்துகள்", "மருந்து"] },
    { key: "hospitalPatientNo", label: "Hospital's patient ID", required: false, aliases: ["patient id", "id", "uhid", "mrn", "mr no", "ip no", "hospital id", "reg no", "registration no", "patient no", "op no", "ip number", "mrd no", "uhid no", "hospital no"] },
    { key: "conditions", label: "Conditions", required: false, aliases: ["conditions", "condition", "other conditions", "known conditions", "comorbidities", "comorbidity", "co morbidities", "comorbid", "history", "medical history", "past history", "diagnosis", "நோய்கள்", "இணை நோய்கள்", "நோய்"] },
    { key: "notes", label: "Notes for Asha", required: false, aliases: ["notes for asha", "notes", "note", "remarks", "remark", "instructions", "comments", "special instructions", "குறிப்புகள்", "குறிப்பு", "கூடுதல் தகவல்"] },
  ];
  static readonly MAX_ROWS = 2000;
  static readonly MAX_FILE_BYTES = 4 * 1024 * 1024;
  static readonly ACCEPT = ".xlsx,.csv";
  static readonly CONDITION_SEPARATORS = /[,;|/\n]|\band\b|&|\+/i;
  static readonly PHONE_DIGITS = 10;
  static readonly PHONE_TEXT = /^\+?[\d\s\-().]+$/;
  static readonly SHORTENED_NUMBER = /^\d+(?:\.\d+)?e[+-]?\d+$/i;
  static readonly PHONE_VALID = /^[6-9]\d{9}$/;
  static readonly PHONE_PREFIXES: [string, number][] = [["0091", 14], ["91", 12], ["0", 11]];
  static readonly TIME_SUFFIX = /[\sT]+\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:[ap]\.?m\.?)?\s*(?:Z|[+-]\d{2}:?\d{2})?$/i;
  static readonly MAX_DISCHARGE_AHEAD_DAYS = 60;
  static readonly INDIA_OFFSET_MS = 5.5 * 3600 * 1000;
  static readonly HEADER_SCAN_ROWS = 40;
  static readonly HEADER_MIN_MATCHES = 2;
  static readonly HEADING_EXTRA_WORDS = ["no", "number", "name", "date", "dt", "of", "details", "detail", "the"];
  static readonly PHONE_SEPARATORS = /[,;/&|\n]|\band\b|\bor\b/i;
  static readonly FOOTER_PATTERN = /^\s*(grand\s+total|sub\s*total|total|no\.?\s+of\s+patients|count|prepared\s+by|checked\s+by|verified\s+by|signature|signed|authori[sz]ed|note\s*:|notes\s*:|page\s+\d|printed|report\s+generated|generated\s+on|end\s+of)/i;
  static readonly GENDERS: Record<string, string> = { m: "male", male: "male", man: "male", boy: "male", "ஆண்": "male", f: "female", female: "female", woman: "female", girl: "female", "பெண்": "female", o: "other", other: "other", transgender: "other", t: "other" };
  static readonly LANGUAGE_WORDS: Record<string, "ta" | "en"> = { ta: "ta", tam: "ta", tamil: "ta", "தமிழ்": "ta", en: "en", eng: "en", english: "en", "ஆங்கிலம்": "en" };
  static readonly PAGE_ROWS = 50;
  static readonly COLUMNS = "id, hospital_id, full_name, phone, surgery_id, discharge_date, surgery_date, language, doctor_id, nurse_id, age, gender, medicines, hospital_patient_no, created_at, updated_at";
  static readonly TITLE_WORDS = ["dr", "dr.", "doctor", "prof", "prof.", "mr", "mr.", "mrs", "mrs.", "ms", "ms.", "sister", "sr", "sr."];
  static readonly MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  static readonly EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
  static readonly SEARCH_MAX = 60;
  static readonly RESULT_RANK: Record<ResultKind, number> = { red: 0, yellow: 1, checks_incomplete: 2, not_complete: 2, green: 3, reading: 4, not_ready: 4 };
  static readonly NO_RESULT_RANK = 4;
}
