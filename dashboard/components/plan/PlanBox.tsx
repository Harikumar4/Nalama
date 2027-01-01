import { PlanList } from "@/components/plan/PlanList";
import { PlanState } from "@/components/plan/PlanState";
import type { PlanView } from "@/lib/plan/type";
import { UiConstant } from "@/lib/ui/constant";

export function PlanBox({ plan, patientId, lacking }: { plan: PlanView; patientId: string; lacking: string[] }) {
  return (
    <section className={`${UiConstant.CARD} space-y-3`} aria-labelledby="next-call-title">
      <div>
        <h2 id="next-call-title" className="font-display text-xl font-bold tracking-tight">
          Next call
        </h2>
        <p className="text-sm text-ink-soft">
          What Asha will ask, in this order.{plan.status === "ready" && plan.day !== null ? ` Written for day ${plan.day} at home.` : ""}
        </p>
      </div>
      <PlanState plan={plan} patientId={patientId} lacking={lacking} />
      <PlanList patientId={patientId} questions={plan.questions} removed={plan.removed} />
    </section>
  );
}
