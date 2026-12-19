"use client";

import { useActionState } from "react";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/auth/type";
import { removeInstruction } from "@/lib/instruction/action";
import type { InstructionItem as Item } from "@/lib/instruction/type";
import { PatientFormat } from "@/lib/patient/format";

export function InstructionItem({ item, patientId, canRemove }: { item: Item; patientId: string; canRemove: boolean }) {
  const [state, run] = useActionState<FormState, FormData>(removeInstruction.bind(null, patientId, item.id), {});
  return (
    <li className="rounded-xl border border-line bg-white/60 px-3 py-2 text-sm">
      <p className="text-ink">{item.text}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-soft">
          {item.writerName ?? "A former staff member"}, {PatientFormat.callTime(item.createdAt)}
        </p>
        {canRemove && (
          <form action={run}>
            <SubmitButton pendingLabel="Removing…" quiet className="!px-3 !py-1 !text-[11px]">
              Remove
            </SubmitButton>
          </form>
        )}
      </div>
      <Notice kind="error">{state.error}</Notice>
    </li>
  );
}
