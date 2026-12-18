import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetForm } from "@/components/auth/ResetForm";
import { Notice } from "@/components/ui/Notice";
import { InviteService } from "@/lib/invite/invite";

async function ResetContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await InviteService.peek(token);
  if (!invite || invite.purpose !== "reset") {
    return (
      <AuthShell title="This link isn't valid">
        <Notice kind="error">This link has already been used or has expired. Ask your admin for a new one.</Notice>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title={`New password for ${invite.fullName}`}
      intro="Choose a new password. This link works once."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-leaf hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <ResetForm token={token} />
    </AuthShell>
  );
}

export default function ResetPage(props: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<AuthShell title="Checking your link…">{null}</AuthShell>}>
      <ResetContent params={props.params} />
    </Suspense>
  );
}
