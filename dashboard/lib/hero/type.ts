import type { Mood } from "@/lib/asha/type";

export type TimeWindow = readonly [start: number, end: number];

export type MoodStep = { window: TimeWindow; mood: Mood };

export type CheckItem = { at: number; label: string; ok: boolean };

export type Outcome = { level: "green" | "yellow" | "red"; dot: string; label: string };
