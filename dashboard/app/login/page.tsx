import { Suspense } from "react";
import { SignedInRedirect } from "@/components/auth/SignedInRedirect";
import { LoginCard } from "@/components/auth/LoginCard";

export default function LoginPage() {
  return (
    <>
      <Suspense fallback={null}>
        <SignedInRedirect />
      </Suspense>
      <LoginCard />
    </>
  );
}
