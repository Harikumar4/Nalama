"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ResultConstant } from "@/lib/result/constant";

export function useResultRefresh(active: boolean): void {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let times = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      times += 1;
      if (times > ResultConstant.REFRESH_TIMES) window.clearInterval(timer);
      else router.refresh();
    }, ResultConstant.REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [active, router]);
}
