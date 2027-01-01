import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { PatientDocuments } from "@/components/document/PatientDocuments";
import { CallHistory } from "@/components/patient/CallHistory";
import { InstructionBox } from "@/components/patient/InstructionBox";
import { InstructionUsed } from "@/components/patient/InstructionUsed";
import { PatientBlocked } from "@/components/patient/PatientBlocked";
import { PatientCalls } from "@/components/patient/PatientCalls";
import { PlanBox } from "@/components/plan/PlanBox";
import { PatientPhone } from "@/components/phone/PatientPhone";
import { PatientDetails } from "@/components/patient/PatientDetails";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { HospitalService } from "@/lib/hospital/hospital";
import { InstructionService } from "@/lib/instruction/instruction";
import { PatientAccess } from "@/lib/patient/access";
import { PhoneConstant } from "@/lib/phone/constant";
import { PhoneStaffService } from "@/lib/phone/staff";
import { PhoneUtil } from "@/lib/phone/util";
import { PatientNotFoundError } from "@/lib/patient/error";
import { PatientFormat } from "@/lib/patient/format";
import { PatientService } from "@/lib/patient/patient";
import { PatientUtil } from "@/lib/patient/util";
import { PlanService } from "@/lib/plan/plan";
import { DocumentSelection } from "@/lib/document/selection";
import { DocumentService } from "@/lib/document/document";
import { TopicService } from "@/lib/topic/topic";
import { CallService } from "@/lib/schedule/call";
import { UiConstant } from "@/lib/ui/constant";

export const maxDuration = 300;

async function PatientContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { staff, db } = await Session.page();
  const missing = <PatientBlocked title="Patient not found" body="That patient isn't in your hospital." />;
  if (!PatientUtil.isId(id)) return missing;
  const detail = await PatientService.detail(db, id).catch((error: unknown) => {
    if (error instanceof PatientNotFoundError) return null;
    throw error;
  });
  if (!detail) return missing;
  const hospital = await HospitalService.get(db);
  const canEdit = PatientAccess.canEdit(staff, detail.patient);
  const own = staff.id === detail.patient.doctor_id || staff.id === detail.patient.nurse_id;
  const [calls, notes, plan] = await Promise.all([
    CallService.forPatient(db, id, new Date(), canEdit),
    InstructionService.forPatient(db, id),
    canEdit ? PlanService.view(db, id) : Promise.resolve(null),
  ]);
  if (plan?.status === "waiting") after(() => PlanService.refresh(id));
  const [topics, chosen, hospitalFiles, ownFiles] = await Promise.all([
    TopicService.list(db),
    PatientService.conditionIds(db, id),
    DocumentService.hospitalFiles(db),
    canEdit ? DocumentService.patientFiles(db, id) : Promise.resolve([]),
  ]);
  const phone = canEdit && PhoneConstant.enabled() ? await PhoneStaffService.status(db, id) : null;
  const selection = DocumentSelection.choose(
    { id: detail.patient.surgery_id, name: detail.surgeryName },
    topics.filter((topic) => chosen.includes(topic.id)),
    hospitalFiles,
    topics.find((topic) => topic.kind === "general") ?? null,
  );
  const lacking = [detail.doctorName ? null : "a doctor", detail.nurseName ? null : "a nurse"].filter((part) => part !== null);
  return (
    <div className="space-y-5">
      <PageHeader
        title={detail.patient.full_name}
        subtitle={`Discharged ${PatientFormat.date(detail.patient.discharge_date)}`}
        actions={
          <>
            <Link href="/patients" className={UiConstant.BUTTON_QUIET}>
              All patients
            </Link>
            {canEdit && (
              <Link href={`/patients/${id}/edit`} className={UiConstant.BUTTON}>
                Edit details
              </Link>
            )}
          </>
        }
      />
      {lacking.length > 0 && (
        <Notice kind="error">
          No calls will be made until {lacking.join(" and ")} {lacking.length === 1 ? "is" : "are"} attached to this patient.
          {staff.role === "admin" ? " Attach them from Edit details." : " Ask your admin to attach them."}
        </Notice>
      )}
      {!canEdit && <Notice kind="note">You can read this page, but only the admin and this patient&apos;s own doctor and nurse can change it.</Notice>}
      {canEdit && PhoneConstant.enabled() && (
        <PatientPhone patientId={id} firstName={PhoneUtil.firstName(detail.patient.full_name)} ready={lacking.length === 0} initial={phone} />
      )}
      <PatientDetails detail={detail} defaultLanguage={PatientUtil.isLanguage(hospital.default_language) ? hospital.default_language : "ta"} />
      <PatientCalls calls={calls} patientId={id} canEdit={canEdit} hours={{ start: hospital.calling_start, end: hospital.calling_end }} />
      <PatientDocuments selection={selection} own={ownFiles} canSeeOwn={canEdit} canEdit={canEdit} patientId={id} />
      {plan && <PlanBox plan={plan} patientId={id} lacking={lacking} />}
      <div className="grid gap-5 lg:grid-cols-2">
        <InstructionBox scope="next_call" items={notes.nextCall} patientId={id} canEdit={canEdit} />
        <InstructionBox scope="every_call" items={notes.everyCall} patientId={id} canEdit={canEdit} />
      </div>
      <InstructionUsed items={notes.used} patientId={id} />
      <CallHistory history={calls.history} visible={canEdit} patientId={id} own={own} />
    </div>
  );
}

export default function PatientPage(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading patient…</p>}>
      <PatientContent params={props.params} />
    </Suspense>
  );
}
