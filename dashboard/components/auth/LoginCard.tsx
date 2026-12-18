import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export function LoginCard() {
  return (
    <AuthShell
      title="Sign in"
      intro="With the username and password you chose. Forgotten your password? Ask your hospital's admin for a reset link."
      footer={
        <>
          New hospital?{" "}
          <Link href="/onboard" className="font-semibold text-leaf hover:underline">
            Onboard your hospital
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
