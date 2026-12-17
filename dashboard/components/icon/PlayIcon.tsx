import { IconConstant } from "@/lib/icon/constant";

/**
 * Description:
 *   A filled play triangle.
 * Returns:
 *   The icon.
 */
export function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      <path d={IconConstant.PLAY} />
    </svg>
  );
}
