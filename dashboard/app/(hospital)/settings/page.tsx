import { Suspense } from "react";
import { SettingsFormView } from "@/components/settings/SettingsFormView";
import { NotAllowed } from "@/components/ui/NotAllowed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { HospitalService } from "@/lib/hospital/hospital";

async function SettingsContent() {
  const session = await Session.adminPage();
  if (!session) return <NotAllowed />;
  const hospital = await HospitalService.get(session.db);
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="How your hospital appears to patients, and when Asha calls." />
      <SettingsFormView hospital={hospital} />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading settings…</p>}>
      <SettingsContent />
    </Suspense>
  );
}
