import { AuthConstant } from "@/lib/auth/constant";
import type { Language } from "@/lib/auth/type";
import { PatientConstant } from "@/lib/patient/constant";
import { PatientListError } from "@/lib/patient/error";
import type { FieldKey, Listed, ListedCall, Mapping } from "@/lib/patient/type";
import type { ResultFacts, ResultLabel } from "@/lib/result/type";
import type { Json } from "@/lib/supabase/database";

export class PatientUtil {
  static cell(row: string[], mapping: Mapping, key: FieldKey): string {
    const index = mapping[key];
    if (index === null || index === undefined) return "";
    return (row[index] ?? "").trim();
  }

  static parseDate(text: string): string | null {
    const value = text.trim().replace(PatientConstant.TIME_SUFFIX, "");
    if (!value) return null;
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(value);
    if (iso) return PatientUtil.ymd(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    const numeric = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(value);
    if (numeric) {
      const year = numeric[3].length === 2 ? 2000 + Number(numeric[3]) : Number(numeric[3]);
      return PatientUtil.ymd(year, Number(numeric[2]), Number(numeric[1]));
    }
    const named = /^(\d{1,2})(?:st|nd|rd|th)?[\s\-/]*([a-z]+)[\s\-/,]*(\d{2,4})$/i.exec(value);
    if (named) {
      const month = PatientConstant.MONTHS.indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
      const year = named[3].length === 2 ? 2000 + Number(named[3]) : Number(named[3]);
      if (month > 0) return PatientUtil.ymd(year, month, Number(named[1]));
    }
    const monthFirst = /^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/i.exec(value);
    if (monthFirst) {
      const month = PatientConstant.MONTHS.indexOf(monthFirst[1].slice(0, 3).toLowerCase()) + 1;
      if (month > 0) return PatientUtil.ymd(Number(monthFirst[3]), month, Number(monthFirst[2]));
    }
    const serial = /^\d{4,6}(\.\d+)?$/.exec(value);
    if (serial) {
      const date = new Date(PatientConstant.EXCEL_EPOCH_MS + Math.floor(Number(value)) * 86400000);
      return PatientUtil.ymd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }
    return null;
  }

  static ymd(year: number, month: number, day: number): string | null {
    if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  static normalizePhone(text: string): string | null {
    const value = text.trim().replace(/\.0+$/, "");
    if (!value || !PatientConstant.PHONE_TEXT.test(value)) return null;
    let digits = value.replace(/\D/g, "");
    for (const [prefix, length] of PatientConstant.PHONE_PREFIXES) {
      if (digits.length === length && digits.startsWith(prefix)) {
        digits = digits.slice(prefix.length);
        break;
      }
    }
    return PatientConstant.PHONE_VALID.test(digits) ? digits : null;
  }

  static phoneReason(text: string): string {
    const value = text.trim();
    if (PatientConstant.SHORTENED_NUMBER.test(value)) {
      return `"${value}" is a number Excel shortened. Format the column as Number or Text in Excel, then export again.`;
    }
    if (/\p{L}/u.test(value)) return `"${value}" has letters in it. Use digits only.`;
    if (!PatientConstant.PHONE_TEXT.test(value)) return `"${value}" isn't a phone number. Use digits only.`;
    const digits = value.replace(/\D/g, "");
    if (digits.length < PatientConstant.PHONE_DIGITS) return `"${value}" has too few digits. An Indian mobile has 10.`;
    if (digits.length > PatientConstant.PHONE_DIGITS + 4) return `"${value}" has too many digits. An Indian mobile has 10.`;
    return `"${value}" isn't an Indian mobile number. It must have 10 digits and start with 6, 7, 8 or 9.`;
  }

  static phonePieces(text: string): string[] {
    return text.split(PatientConstant.PHONE_SEPARATORS).map((piece) => piece.trim()).filter((piece) => piece);
  }

  static ignoredPhones(text: string): string[] {
    const pieces = PatientUtil.phonePieces(text);
    if (pieces.length < 2) return [];
    return pieces.filter((piece) => PatientUtil.normalizePhone(piece) === null);
  }

  static phones(text: string): string[] {
    const pieces = PatientUtil.phonePieces(text);
    const found = pieces.map((piece) => PatientUtil.normalizePhone(piece)).filter((phone): phone is string => phone !== null);
    if (pieces.length === 1 && found.length === 0) return PatientUtil.joinedPhones(pieces[0]);
    return found;
  }

  static joinedPhones(piece: string): string[] {
    if (!PatientConstant.PHONE_TEXT.test(piece)) return [];
    const digits = piece.replace(/\D/g, "");
    if (digits.length < 2 * PatientConstant.PHONE_DIGITS || digits.length > 2 * (PatientConstant.PHONE_DIGITS + 4)) return [];
    for (let at = PatientConstant.PHONE_DIGITS; at <= PatientConstant.PHONE_DIGITS + 4; at++) {
      const first = PatientUtil.normalizePhone(digits.slice(0, at));
      const second = PatientUtil.normalizePhone(digits.slice(at));
      if (first && second) return [first, second];
    }
    return [];
  }

  static hasLetter(text: string): boolean {
    return /\p{L}/u.test(text);
  }

  static daysAhead(date: string, now: Date): number {
    const [year, month, day] = date.split("-").map(Number);
    const today = new Date(now.getTime() + PatientConstant.INDIA_OFFSET_MS);
    const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    return Math.round((Date.UTC(year, month - 1, day) - start) / 86400000);
  }

  static normalizeName(text: string): string {
    return text.replace(/\s+/g, " ").trim();
  }

  static identityKey(phone: string, fullName: string): string {
    return `${phone}|${PatientUtil.normalizeName(fullName).toLowerCase()}`;
  }

  static splitConditions(text: string): string[] {
    const seen = new Set<string>();
    const names: string[] = [];
    for (const part of text.split(PatientConstant.CONDITION_SEPARATORS)) {
      const name = PatientUtil.normalizeName(part);
      const key = name.toLowerCase();
      if (!name || key === "nil" || key === "none" || key === "na" || key === "n/a" || key === "-" || seen.has(key)) continue;
      seen.add(key);
      names.push(name);
    }
    return names;
  }

  static staffKey(name: string): string {
    return name
      .toLowerCase()
      .replace(/[.,]/g, " ")
      .split(/\s+/)
      .filter((word) => word && !PatientConstant.TITLE_WORDS.includes(word) && !PatientConstant.TITLE_WORDS.includes(`${word}.`))
      .join(" ");
  }

  static matchStaff<T extends { fullName: string }>(name: string, staff: T[]): T | null {
    const key = PatientUtil.staffKey(name);
    if (!key) return null;
    const exact = staff.filter((member) => PatientUtil.staffKey(member.fullName) === key);
    if (exact.length === 1) return exact[0];
    const loose = staff.filter((member) => {
      const theirs = PatientUtil.staffKey(member.fullName);
      return theirs.includes(key) || key.includes(theirs);
    });
    return loose.length === 1 ? loose[0] : null;
  }

  static parseLanguage(text: string): Language | null {
    return PatientConstant.LANGUAGE_WORDS[text.trim().toLowerCase().replace(/\./g, "")] ?? null;
  }

  static isLanguage(value: string | null): value is Language {
    return AuthConstant.LANGUAGES.some((code) => code === value);
  }

  static parseAge(text: string): number | null {
    const match = /^(\d{1,3})(?:\.0+)?(?:\s*(?:y|yr|yrs|year|years))?$/i.exec(text.trim());
    if (!match) return null;
    const age = Number(match[1]);
    return age >= 0 && age <= 130 ? age : null;
  }

  static parseGender(text: string): string | null {
    return PatientConstant.GENDERS[text.trim().toLowerCase().replace(/\./g, "")] ?? null;
  }

  static searchFilter(term: string): string {
    const text = term.trim();
    if (!text) return "";
    const like = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;
    const quote = (pattern: string) => `"${pattern.replace(/[\\"]/g, "\\$&")}"`;
    const parts = [`full_name.ilike.${quote(like(text))}`, `hospital_patient_no.ilike.${quote(like(text))}`];
    const digits = text.replace(/\D/g, "");
    if (digits.length >= 3) parts.push(`phone.ilike.${quote(like(digits))}`);
    return parts.join(",");
  }

  static listed(data: Json): Listed {
    if (data === null || typeof data !== "object" || Array.isArray(data) || typeof data.total !== "number" || !Array.isArray(data.items)) throw new PatientListError();
    return data as unknown as Listed;
  }

  static resultFacts(call: ListedCall): ResultFacts {
    return {
      status: call.status,
      endReason: call.end_reason,
      answeredAt: call.answered_at,
      endedAt: call.ended_at,
      level: call.level,
      staffLevel: call.staff_level,
      staffName: call.staff_name,
      ashaLevel: call.asha_level,
      reviewLevel: call.review_level,
      reviewStatus: call.review_status,
      reviewStartedAt: call.review_started_at,
      saidGoodbye: call.said_goodbye,
      safetyAnswered: call.safety_answered,
    };
  }

  static resultRank(label: ResultLabel | null): number {
    return label ? PatientConstant.RESULT_RANK[label.kind] : PatientConstant.NO_RESULT_RANK;
  }

  static isId(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }

  static optional(text: string): string | null {
    const value = text.trim();
    return value ? value : null;
  }
}
