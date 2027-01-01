"use client";

import { PlanScreen } from "@/components/plan/constant";
import { usePlanRefresh } from "@/components/plan/usePlanRefresh";
import { Notice } from "@/components/ui/Notice";

export function PlanWatch() {
  const stopped = usePlanRefresh();
  return (
    <Notice kind="note">
      {stopped ? PlanScreen.MESSAGE.slow : PlanScreen.MESSAGE.writing} {PlanScreen.MESSAGE.basic}
    </Notice>
  );
}
