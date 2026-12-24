import Link from "next/link";
import { Suspense } from "react";
import { PatientPager } from "@/components/patient/PatientPager";
import { PatientRow } from "@/components/patient/PatientRow";
import { PatientSearch } from "@/components/patient/PatientSearch";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { PatientService } from "@/lib/patient/patient";
import { UiConstant } from "@/lib/ui/constant";

async function PatientsContent({ searchParams }: { searchParams: PageProps<"/patients">["searchParams"] }) {
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q : "";
  const page = typeof query.page === "string" ? Number(query.page) : 1;
  const { staff, db } = await Session.page();
  const admin = staff.role === "admin";
  const now = new Date();
  const list = await PatientService.list(db, search, page, now);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Patients"
        subtitle="Everyone Asha will call, with their doctor and nurse."
        actions={
          admin ? (
            <>
              <Link href="/staff" className={UiConstant.BUTTON_QUIET}>
                Invite staff
              </Link>
              <Link href="/patients/new" className={UiConstant.BUTTON_QUIET}>
                Add patient
              </Link>
              <Link href="/patients/import" className={UiConstant.BUTTON}>
                Import patients
              </Link>
            </>
          ) : null
        }
      />
      <PatientSearch search={search} />
      {list.total === 0 ? (
        search ? (
          <EmptyState title="No patients match" body={`Nobody in your hospital matches "${search}". Check the spelling, or try part of the phone number.`} />
        ) : (
          <EmptyState
            title="No patients yet"
            body={admin ? "Import your discharge list from Excel, or add a patient by hand. Made-up patients only." : "Your admin hasn't added any patients yet."}
          />
        )
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            {list.total} {list.total === 1 ? "patient" : "patients"}
            {search ? ` matching "${search}"` : ""}
          </p>
          <div>
            <div className="hidden grid-cols-[1.4fr_1.2fr_0.9fr_1fr_1fr_0.8fr_1.1fr_auto] gap-x-4 border-b border-line px-3 pb-2 text-xs font-bold uppercase tracking-[0.08em] text-ink-soft lg:grid">
              <span>Patient</span>
              <span>Surgery</span>
              <span>Discharged</span>
              <span>Doctor</span>
              <span>Nurse</span>
              <span>Call language</span>
              <span>Next call</span>
              <span className="w-12" />
            </div>
            <ul className="space-y-2 lg:space-y-0">
              {list.items.map((patient) => (
                <PatientRow key={patient.id} patient={patient} canEdit={admin || patient.doctorId === staff.id || patient.nurseId === staff.id} now={now} />
              ))}
            </ul>
          </div>
          <PatientPager page={list.page} pages={list.pages} search={search} />
        </>
      )}
    </div>
  );
}

export default function PatientsPage(props: PageProps<"/patients">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading patients…</p>}>
      <PatientsContent searchParams={props.searchParams} />
    </Suspense>
  );
}
