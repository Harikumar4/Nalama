import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { ShellFallback } from "@/components/shell/ShellFallback";
import { Session } from "@/lib/auth/session";
import { HospitalService } from "@/lib/hospital/hospital";

async function SignedInShell({ children }: { children: ReactNode }) {
  const { staff, db } = await Session.page();
  const hospital = await HospitalService.get(db);
  return (
    <AppShell staff={staff} hospitalName={hospital.name}>
      {children}
    </AppShell>
  );
}

export default function HospitalLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <SignedInShell>{children}</SignedInShell>
    </Suspense>
  );
}
