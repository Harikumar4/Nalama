"use client";

import { PlanScreen } from "@/components/plan/constant";
import { PlanWatch } from "@/components/plan/PlanWatch";
import { usePlanAction } from "@/components/plan/usePlanAction";
import { Notice } from "@/components/ui/Notice";
import { retryPlan } from "@/lib/plan/action";
import { UiConstant } from "@/lib/ui/constant";

export function PlanRetry({ patientId }: { patientId: string }) {
  const { busy, error, message, run } = usePlanAction();
  return (
    <div className="space-y-2">
      {!message && (
        <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-busy={busy} onClick={() => void run(() => retryPlan(patientId), PlanScreen.MESSAGE.started)}>
          {busy ? "Starting…" : "Try again"}
        </button>
      )}
      <Notice kind="error">{error}</Notice>
      {message && <PlanWatch />}
    </div>
  );
}
