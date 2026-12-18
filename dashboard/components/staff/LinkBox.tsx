"use client";

import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/ui/CopyButton";

export function LinkBox({ path, label }: { path: string; label: string }) {
  const origin = useSyncExternalStore(
    () => () => undefined,
    () => window.location.origin,
    () => "",
  );
  const url = `${origin}${path}`;
  return (
    <div className="mt-5 rounded-2xl bg-leaf-tint p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-leaf">{label}</p>
      <p className="mt-1.5 break-all font-mono text-[13px] text-ink">{url}</p>
      <div className="mt-3">
        <CopyButton text={url} />
      </div>
    </div>
  );
}
