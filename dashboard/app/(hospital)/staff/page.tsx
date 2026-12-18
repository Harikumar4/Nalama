import { Suspense } from "react";
import { InviteForm } from "@/components/staff/InviteForm";
import { StaffList } from "@/components/staff/StaffList";
import { NotAllowed } from "@/components/ui/NotAllowed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { InviteService } from "@/lib/invite/invite";

async function StaffContent() {
  const session = await Session.adminPage();
  if (!session) return <NotAllowed />;
  const { staff, invites } = await InviteService.list(session.db);
  return (
    <div className="space-y-8">
      <PageHeader
        title="Staff"
        subtitle="Invite doctors and nurses with a one-time link. Each person picks their own username and password."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <InviteForm />
        <StaffList staff={staff} invites={invites} selfId={session.staff.id} />
      </div>
    </div>
  );
}

export default function StaffPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading staff…</p>}>
      <StaffContent />
    </Suspense>
  );
}
