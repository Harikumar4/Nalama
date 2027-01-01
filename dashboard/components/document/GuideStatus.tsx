"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { retryGuide } from "@/lib/guide/action";
import { GuideConstant } from "@/lib/guide/constant";
import type { GuideState } from "@/lib/guide/type";
import { UiConstant } from "@/lib/ui/constant";

export function GuideStatus({ documentId, fileName, state }: { documentId: string; fileName: string; state: Exclude<GuideState, "ready"> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function retry(): Promise<void> {
    setError("");
    setBusy(true);
    const result = await retryGuide(documentId).catch(() => null);
    setBusy(false);
    router.refresh();
    if (!result) return setError(GuideConstant.MESSAGE.dropped);
    if (!result.ok) return setError(result.error ?? GuideConstant.MESSAGE.failed);
  }

  return (
    <div className="mt-1 space-y-2">
      <p className="text-xs text-ink-soft" role="status">
        {GuideConstant.MESSAGE[state]}
      </p>
      {state !== "processing" && (
        <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-busy={busy} aria-label={`Try again for ${fileName}`} onClick={retry}>
          {busy ? "Starting…" : "Try again"}
        </button>
      )}
      <Notice kind="error">{error}</Notice>
    </div>
  );
}
