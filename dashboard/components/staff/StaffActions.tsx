"use client";

import { useState, useTransition } from "react";
import { LinkBox } from "@/components/staff/LinkBox";
import { Notice } from "@/components/ui/Notice";
import { createResetLink, deactivateStaff } from "@/lib/invite/action";
import { UiConstant } from "@/lib/ui/constant";

export function StaffActions({ staffId, name }: { staffId: string; name: string }) {
  const [pending, start] = useTransition();
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="w-full sm:w-auto">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          className={UiConstant.BUTTON_SMALL}
          onClick={() =>
            start(async () => {
              setError(null);
              const result = await createResetLink(staffId);
              if (result.link) setLink(result.link);
              else setError(result.error ?? "Something went wrong.");
            })
          }
        >
          {pending ? "Working…" : "Reset link"}
        </button>
        <button
          type="button"
          disabled={pending}
          className={UiConstant.BUTTON_DANGER}
          onClick={() => {
            if (!window.confirm(`Switch off ${name}? They lose access immediately. Their past work stays.`)) return;
            start(async () => {
              setError(null);
              const result = await deactivateStaff(staffId);
              if (!result.ok) setError(result.error ?? "Something went wrong.");
            });
          }}
        >
          Switch off
        </button>
      </div>
      {link && <LinkBox path={link} label={`Reset link for ${name}, shown once`} />}
      {error && (
        <div className="mt-3">
          <Notice kind="error">{error}</Notice>
        </div>
      )}
    </div>
  );
}
