"use client";

import { useSyncExternalStore } from "react";
import { MotionUtil } from "@/lib/motion/util";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(MotionUtil.subscribe, MotionUtil.prefersReduced, MotionUtil.serverValue);
}
