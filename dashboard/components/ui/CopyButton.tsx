"use client";

import { useState } from "react";
import { UiConstant } from "@/lib/ui/constant";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={UiConstant.BUTTON_SMALL}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
