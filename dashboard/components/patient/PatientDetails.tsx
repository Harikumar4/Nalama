import { PatientFormat } from "@/lib/patient/format";
import { AuthConstant } from "@/lib/auth/constant";
import type { Language } from "@/lib/auth/type";
import type { PatientDetail } from "@/lib/patient/type";
import { PatientUtil } from "@/lib/patient/util";
import { UiConstant } from "@/lib/ui/constant";

export function PatientDetails({ detail, defaultLanguage }: { detail: PatientDetail; defaultLanguage: Language }) {
  const { patient } = detail;
  const own = PatientUtil.isLanguage(patient.language) ? patient.language : null;
  const language = own ? AuthConstant.LANGUAGE_LABEL[own] : `${AuthConstant.LANGUAGE_LABEL[defaultLanguage]} (hospital's default)`;
  const rows: [string, string | null][] = [
    ["Phone", patient.phone],
    ["Surgery", detail.surgeryName],
    ["Conditions", detail.conditionNames.length ? detail.conditionNames.join(", ") : null],
    ["Discharge date", PatientFormat.date(patient.discharge_date)],
    ["Surgery date", patient.surgery_date ? PatientFormat.date(patient.surgery_date) : null],
    ["Age", patient.age === null ? null : `${patient.age} years`],
    ["Gender", patient.gender ? patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1) : null],
    ["Medicines", patient.medicines],
    ["Hospital's patient number", patient.hospital_patient_no],
    ["Doctor", detail.doctorName],
    ["Nurse", detail.nurseName],
    ["Call language", language],
  ];
  return (
    <section className={UiConstant.CARD}>
      <h2 className="font-display text-xl font-bold tracking-tight">Details</h2>
      <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">{label}</dt>
            <dd className={value ? "mt-0.5 whitespace-pre-line text-ink" : "mt-0.5 text-ink-soft"}>{value ?? "Not given"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
