import Link from "next/link";
import { Suspense } from "react";
import { SignedInRedirect } from "@/components/auth/SignedInRedirect";
import { AuthShell } from "@/components/auth/AuthShell";
import { OnboardForm } from "@/components/auth/OnboardForm";

export default function OnboardPage() {
  return (
    <>
      <Suspense fallback={null}>
        <SignedInRedirect />
      </Suspense>
    <AuthShell
      title="Onboard your hospital"
      intro={
        <>
          One short form. You become the hospital&apos;s admin and can then invite doctors and nurses and import
          patients. This demo is for made-up patients only.
        </>
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-leaf hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <OnboardForm />
    </AuthShell>
    </>
  );
}
