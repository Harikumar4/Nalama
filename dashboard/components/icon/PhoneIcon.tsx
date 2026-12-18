import { IconConstant } from "@/lib/icon/constant";

export function PhoneIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-4 ${className}`} fill="currentColor" aria-hidden="true">
      <path d={IconConstant.PHONE} />
    </svg>
  );
}
