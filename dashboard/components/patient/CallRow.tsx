"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/auth/type";
import { PatientFormat } from "@/lib/patient/format";
import { cancelCall, moveCall } from "@/lib/schedule/action";
import type { CallItem } from "@/lib/schedule/type";
import { ScheduleUtil } from "@/lib/schedule/util";
import { UiConstant } from "@/lib/ui/constant";

export function CallRow({ call, patientId, canEdit }: { call: CallItem; patientId: string; canEdit: boolean }) {
  const [mode, setMode] = useState<"view" | "move" | "cancel">("view");
  const [moved, move] = useActionState<FormState, FormData>(moveCall.bind(null, patientId, call.id), {});
  const [cancelled, cancel] = useActionState<FormState, FormData>(cancelCall.bind(null, patientId, call.id), {});
  const local = ScheduleUtil.local(new Date(call.scheduledAt));
  const guard = (
    <>
      <input type="hidden" name="expectedAt" value={call.scheduledAt} />
      <input type="hidden" name="expectedChangedAt" value={call.changedAt ?? ""} />
    </>
  );
  return (
    <li className="rounded-2xl border border-line bg-white/60 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">{PatientFormat.callTime(call.scheduledAt)}</p>
          <p className="text-xs text-ink-soft">{PatientFormat.trail(call)}</p>
        </div>
        {canEdit && mode === "view" && (
          <div className="flex gap-2">
            <button type="button" className={UiConstant.BUTTON_SMALL} onClick={() => setMode("move")}>
              Move
            </button>
            <button type="button" className={UiConstant.BUTTON_DANGER} onClick={() => setMode("cancel")}>
              Cancel call
            </button>
          </div>
        )}
      </div>
      {mode === "move" && (
        <form action={move} className="mt-3 space-y-2">
          {guard}
          <label className="block text-[13px] font-semibold text-ink" htmlFor={`when-${call.id}`}>
            New time (India time)
          </label>
          <Input id={`when-${call.id}`} type="datetime-local" name="when" required defaultValue={moved.values?.when ?? `${local.date}T${local.time}`} />
          <Notice kind="error">{moved.error}</Notice>
          <div className="flex gap-2">
            <SubmitButton pendingLabel="Moving…">Move call</SubmitButton>
            <button type="button" className={UiConstant.BUTTON_QUIET} onClick={() => setMode("view")}>
              Keep it
            </button>
          </div>
        </form>
      )}
      {mode === "cancel" && (
        <form action={cancel} className="mt-3 space-y-2">
          {guard}
          <Notice kind="note">Cancel this call? It can&apos;t be brought back. To call again, add a new call.</Notice>
          <Notice kind="error">{cancelled.error}</Notice>
          <div className="flex gap-2">
            <SubmitButton pendingLabel="Cancelling…" quiet>
              Yes, cancel it
            </SubmitButton>
            <button type="button" className={UiConstant.BUTTON_QUIET} onClick={() => setMode("view")}>
              Keep it
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
