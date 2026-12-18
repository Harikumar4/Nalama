"use client";

import { useFormStatus } from "react-dom";
import { UiConstant } from "@/lib/ui/constant";

export function SubmitButton({
  children,
  pendingLabel = "Working…",
  quiet = false,
  className = "",
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  quiet?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`${quiet ? UiConstant.BUTTON_QUIET : UiConstant.BUTTON} ${className}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
