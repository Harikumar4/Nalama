"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { DocumentConstant } from "@/lib/document/constant";
import { openDocument, removeDocument } from "@/lib/document/action";
import { UiConstant } from "@/lib/ui/constant";

export function DocumentActions({ documentId, fileName, patientId, canRemove }: { documentId: string; fileName: string; patientId: string | null; canRemove: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open(): Promise<void> {
    setError("");
    setBusy(true);
    const tab = window.open("", "_blank");
    const result = await openDocument(documentId).catch(() => null);
    setBusy(false);
    if (!result) {
      tab?.close();
      return setError(DocumentConstant.DROPPED);
    }
    if (!result.url) {
      tab?.close();
      return setError(result.error ?? "That file isn't available.");
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = result.url;
    } else window.location.assign(result.url);
  }

  async function remove(): Promise<void> {
    setBusy(true);
    const result = await removeDocument(documentId, patientId).catch(() => null);
    setBusy(false);
    router.refresh();
    if (!result) return setError(DocumentConstant.DROPPED);
    if (!result.ok) return setError(result.error ?? "That file couldn't be removed.");
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-label={`Open ${fileName}`} onClick={open}>
          Open
        </button>
        {canRemove && !asking && (
          <button type="button" className={UiConstant.BUTTON_DANGER} disabled={busy} aria-label={`Remove ${fileName}`} onClick={() => setAsking(true)}>
            Remove
          </button>
        )}
      </div>
      {asking && (
        <div className="space-y-2">
          <Notice kind="note">Remove this file? Asha will stop using it. This can&apos;t be undone.</Notice>
          <div className="flex gap-2">
            <button type="button" className={UiConstant.BUTTON_DANGER} disabled={busy} aria-label={`Yes, remove ${fileName}`} onClick={remove}>
              {busy ? "Removing…" : "Yes, remove it"}
            </button>
            <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} onClick={() => setAsking(false)}>
              Keep it
            </button>
          </div>
        </div>
      )}
      <Notice kind="error">{error}</Notice>
    </div>
  );
}
