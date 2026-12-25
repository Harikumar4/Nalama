import Link from "next/link";
import { ResultTag } from "@/components/result/ResultTag";
import { PatientFormat } from "@/lib/patient/format";
import type { PatientListItem } from "@/lib/patient/type";
import { UiConstant } from "@/lib/ui/constant";

export function PatientRow({ patient, canEdit, now }: { patient: PatientListItem; canEdit: boolean; now: Date }) {
  const missing = !patient.doctorName || !patient.nurseName;
  return (
    <li className="grid gap-x-4 gap-y-1 rounded-2xl border border-line bg-white/60 px-4 py-3 text-sm lg:grid-cols-[1.4fr_1.2fr_0.9fr_1fr_1fr_0.8fr_1.1fr_auto] lg:items-center lg:rounded-none lg:border-0 lg:border-b lg:bg-transparent lg:px-3 lg:py-2.5">
      <div>
        <Link href={`/patients/${patient.id}`} className="font-semibold text-ink underline-offset-2 hover:text-leaf hover:underline">
          {patient.fullName}
        </Link>
        <p className="text-xs text-ink-soft">{patient.phone}</p>
        {patient.result && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <ResultTag label={patient.result} />
            {patient.unseenSince && <span className="text-xs font-semibold text-alarm">Not seen yet, {PatientFormat.waited(patient.unseenSince, now)}</span>}
          </p>
        )}
      </div>
      <p>{patient.surgeryName}</p>
      <p>
        <span className="text-xs text-ink-soft lg:hidden">Discharged </span>
        {PatientFormat.date(patient.dischargeDate)}
      </p>
      <p className={patient.doctorName ? "" : "font-medium text-alarm"}>{patient.doctorName ?? "No doctor"}</p>
      <p className={patient.nurseName ? "" : "font-medium text-alarm"}>{patient.nurseName ?? "No nurse"}</p>
      <p>{PatientFormat.language(patient.language)}</p>
      <p>
        {missing ? (
          <span className="font-medium text-alarm">No calls until both are attached</span>
        ) : patient.nextCall ? (
          PatientFormat.callTime(patient.nextCall)
        ) : (
          <span className="text-ink-soft">None scheduled</span>
        )}
      </p>
      <div className="lg:text-right">
        {canEdit && (
          <Link href={`/patients/${patient.id}/edit`} className={UiConstant.BUTTON_SMALL}>
            Edit
          </Link>
        )}
      </div>
    </li>
  );
}
