import { Suspense } from "react";
import { PatientForm } from "@/components/patient/PatientForm";
import { NotAllowed } from "@/components/ui/NotAllowed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { addPatient } from "@/lib/patient/action";
import { PatientService } from "@/lib/patient/patient";
import { TopicService } from "@/lib/topic/topic";

async function NewPatientContent() {
  const session = await Session.adminPage();
  if (!session) return <NotAllowed />;
  const [topics, staff] = await Promise.all([TopicService.list(session.db), PatientService.staffOptions(session.db)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Add a patient" subtitle="Made-up patients only in this demo." />
      <PatientForm
        action={addPatient}
        values={{}}
        surgeries={topics.filter((topic) => topic.kind === "surgery")}
        conditions={topics.filter((topic) => topic.kind === "condition")}
        chosenConditions={[]}
        doctors={staff.filter((member) => member.role === "doctor")}
        nurses={staff.filter((member) => member.role === "nurse")}
        canAssign
        showNotes
        expectedUpdatedAt=""
        reloadHref="/patients/new"
      />
    </div>
  );
}

export default function NewPatientPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading…</p>}>
      <NewPatientContent />
    </Suspense>
  );
}
