"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PlanScreen } from "@/components/plan/constant";

export function usePlanRefresh(): boolean {
  const router = useRouter();
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    let times = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      times += 1;
      if (times > PlanScreen.REFRESH_TIMES) {
        window.clearInterval(timer);
        setStopped(true);
      } else router.refresh();
    }, PlanScreen.REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [router]);
  return stopped;
}
