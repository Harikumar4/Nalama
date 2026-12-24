"use client";

import { useActionState } from "react";
import { useResultRefresh } from "@/components/result/useResultRefresh";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/auth/type";
import { retryReview } from "@/lib/result/action";

export function ResultRetry({ patientId, callId }: { patientId: string; callId: string }) {
  const [state, run] = useActionState<FormState, FormData>(retryReview.bind(null, patientId, callId), {});
  useResultRefresh(state.ok === true);
  return (
    <form action={run} className="space-y-2">
      {!state.ok && (
        <SubmitButton pendingLabel="Starting…" quiet className="!px-3.5 !py-1.5 !text-[12px]">
          Try again
        </SubmitButton>
      )}
      <Notice kind="error">{state.error}</Notice>
      <Notice kind="note">{state.ok ? state.message : null}</Notice>
    </form>
  );
}
