import { Suspense } from "react";
import { ImportWizard } from "@/components/patient/ImportWizard";
import { NotAllowed } from "@/components/ui/NotAllowed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { UiConstant } from "@/lib/ui/constant";

async function ImportContent() {
  const session = await Session.adminPage();
  if (!session) return <NotAllowed />;
  return (
    <div className="space-y-6">
      <PageHeader title="Import patients" subtitle={UiConstant.DEMO_NOTE} />
      <ImportWizard />
    </div>
  );
}

export default function ImportPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading…</p>}>
      <ImportContent />
    </Suspense>
  );
}
