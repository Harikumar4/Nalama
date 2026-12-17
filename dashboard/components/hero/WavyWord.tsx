import type { ReactNode } from "react";
import { HeroConstant } from "@/lib/hero/constant";

/**
 * Description:
 *   A word with a thin green sound-wave line moving underneath it. The line is twice the
 *   word's width and slides sideways in a loop (.wavy-line in globals.css).
 * Args:
 *   children: the word.
 * Returns:
 *   The word with its underline.
 */
export function WavyWord({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block">
      {children}
      <span
        className="absolute inset-x-[0.02em] -bottom-[0.1em] h-[0.16em] overflow-hidden text-leaf"
        aria-hidden="true"
      >
        <svg
          className="wavy-line absolute left-0 top-0 h-full w-[200%]"
          viewBox="0 0 400 20"
          preserveAspectRatio="none"
        >
          <path
            d={HeroConstant.UNDERLINE_WAVE}
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </span>
    </span>
  );
}
