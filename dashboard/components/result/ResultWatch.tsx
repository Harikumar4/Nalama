"use client";

import { useResultRefresh } from "@/components/result/useResultRefresh";

export function ResultWatch() {
  useResultRefresh(true);
  return <span className="sr-only" role="status">This page updates by itself while the call is being read.</span>;
}
