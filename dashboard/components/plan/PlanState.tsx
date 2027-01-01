import { PlanScreen } from "@/components/plan/constant";
import { PlanRetry } from "@/components/plan/PlanRetry";
import { PlanWatch } from "@/components/plan/PlanWatch";
import { PlanScreenUtil } from "@/components/plan/util";
import { Notice } from "@/components/ui/Notice";
import type { PlanView } from "@/lib/plan/type";

export function PlanState({ plan, patientId, lacking }: { plan: PlanView; patientId: string; lacking: string[] }) {
  const halted = plan.status === "failed" || (plan.stuck && plan.status !== "ready");
  return (
    <div className="space-y-2">
      {lacking.length > 0 && <Notice kind="note">{PlanScreenUtil.blocked(lacking)}</Notice>}
      {halted && (
        <>
          <Notice kind="error">
            {plan.status === "failed" ? PlanScreen.MESSAGE.failed : PlanScreen.MESSAGE.stuck} {PlanScreen.MESSAGE.basic}
          </Notice>
          <PlanRetry patientId={patientId} />
        </>
      )}
      {!halted && plan.status !== "ready" && <PlanWatch />}
      {plan.status === "ready" && plan.long && <Notice kind="note">{PlanScreenUtil.long(plan.questions.length)}</Notice>}
      {plan.status === "ready" && plan.leftOut && <Notice kind="note">{PlanScreen.MESSAGE.leftOut}</Notice>}
      {plan.status === "ready" && !plan.guidesSearched && <Notice kind="note">{PlanScreen.MESSAGE.noGuides}</Notice>}
    </div>
  );
}
