"use client";

import { useSyncExternalStore } from "react";
import { MotionUtil } from "@/lib/motion/util";

/**
 * Description:
 *   Follows the visitor's "reduce motion" setting, updating if they change it.
 * Returns:
 *   True when the visitor prefers less motion.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(MotionUtil.subscribe, MotionUtil.prefersReduced, MotionUtil.serverValue);
}
