import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { JoinForm } from "@/components/auth/JoinForm";
import { Notice } from "@/components/ui/Notice";
import { InviteService } from "@/lib/invite/invite";

async function JoinContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await InviteService.peek(token);
  if (!invite || invite.purpose !== "join") {
    return (
      <AuthShell title="This link isn't valid">
        <Notice kind="error">This link has already been used or has expired. Ask your admin for a new one.</Notice>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title={`Welcome, ${invite.fullName}`}
      intro={`You're joining as a ${invite.role}. Pick a username and a password. This link works once.`}
      footer={
        <>
          Already joined?{" "}
          <Link href="/login" className="font-semibold text-leaf hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <JoinForm token={token} />
    </AuthShell>
  );
}

export default function JoinPage(props: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<AuthShell title="Checking your link…">{null}</AuthShell>}>
      <JoinContent params={props.params} />
    </Suspense>
  );
}
