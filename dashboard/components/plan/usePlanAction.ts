"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PlanScreen } from "@/components/plan/constant";
import type { PlanResult } from "@/lib/plan/type";

export function usePlanAction(): { busy: boolean; error: string; message: string; run: (action: () => Promise<PlanResult>, done: string) => Promise<boolean> } {
  const router = useRouter();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function run(action: () => Promise<PlanResult>, done: string): Promise<boolean> {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const result = await action().catch(() => null);
    running.current = false;
    setBusy(false);
    router.refresh();
    if (!result) setError(PlanScreen.MESSAGE.dropped);
    else if (!result.ok) setError(result.error ?? PlanScreen.MESSAGE.refused);
    else setMessage(done);
    return result?.ok === true;
  }

  return { busy, error, message, run };
}
