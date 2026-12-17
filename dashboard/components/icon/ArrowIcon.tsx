import { IconConstant } from "@/lib/icon/constant";

/**
 * Description:
 *   An arrow pointing up and to the right.
 * Args:
 *   className: extra classes, for example a hover rotation.
 * Returns:
 *   The icon.
 */
export function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`size-4 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={IconConstant.ARROW} />
    </svg>
  );
}
