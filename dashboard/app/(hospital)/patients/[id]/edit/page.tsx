import { Suspense } from "react";
import { PatientBlocked } from "@/components/patient/PatientBlocked";
import { PatientForm } from "@/components/patient/PatientForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { editPatient } from "@/lib/patient/action";
import { PatientNotFoundError } from "@/lib/patient/error";
import { PatientService } from "@/lib/patient/patient";
import { TopicService } from "@/lib/topic/topic";

async function EditContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { staff, db } = await Session.page();
  const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!pattern.test(id)) return <PatientBlocked title="Patient not found" body="That patient isn't in your hospital." />;
  const patient = await PatientService.get(db, id).catch((error: unknown) => {
    if (error instanceof PatientNotFoundError) return null;
    throw error;
  });
  if (!patient) return <PatientBlocked title="Patient not found" body="That patient isn't in your hospital." />;
  const admin = staff.role === "admin";
  if (!admin && patient.doctor_id !== staff.id && patient.nurse_id !== staff.id) {
    return <PatientBlocked title="Not your patient" body="You can edit only patients who are attached to you." />;
  }
  const [topics, people, chosen] = await Promise.all([TopicService.list(db), PatientService.staffOptions(db), PatientService.conditionIds(db, id)]);
  const surgery = topics.find((topic) => topic.id === patient.surgery_id);
  return (
    <div className="space-y-6">
      <PageHeader title={`Edit ${patient.full_name}`} subtitle="Changes save when you press Save." />
      <PatientForm
        action={editPatient.bind(null, id)}
        values={{
          fullName: patient.full_name,
          phone: patient.phone,
          surgeryName: surgery?.name ?? "",
          dischargeDate: patient.discharge_date,
          surgeryDate: patient.surgery_date ?? "",
          language: patient.language ?? "",
          doctorId: patient.doctor_id ?? "",
          nurseId: patient.nurse_id ?? "",
          age: patient.age === null ? "" : String(patient.age),
          gender: patient.gender ?? "",
          medicines: patient.medicines ?? "",
          hospitalPatientNo: patient.hospital_patient_no ?? "",
        }}
        surgeries={topics.filter((topic) => topic.kind === "surgery")}
        conditions={topics.filter((topic) => topic.kind === "condition")}
        chosenConditions={chosen}
        doctors={people.filter((member) => member.role === "doctor")}
        nurses={people.filter((member) => member.role === "nurse")}
        canAssign={admin}
        showNotes={false}
        expectedUpdatedAt={patient.updated_at}
        reloadHref={`/patients/${id}/edit`}
      />
    </div>
  );
}

export default function EditPatientPage(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading…</p>}>
      <EditContent params={props.params} />
    </Suspense>
  );
}
