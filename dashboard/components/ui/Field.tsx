import type { ReactNode } from "react";

export function Field({
  label,
  name,
  error,
  errorField,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  errorField?: string;
  hint?: string;
  children: ReactNode;
}) {
  const mine = error && errorField === name;
  return (
    <label className="block">
      <span className="text-[13px] font-semibold text-ink">{label}</span>
      {hint && <span className="mt-0.5 block text-xs text-ink-soft">{hint}</span>}
      <span className="mt-1.5 block">{children}</span>
      {mine && (
        <span role="alert" className="mt-1 block text-xs font-medium text-alarm">
          {error}
        </span>
      )}
    </label>
  );
}
