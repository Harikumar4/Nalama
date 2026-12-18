import type { CheckItem, MoodStep, Outcome, TimeWindow } from "@/lib/hero/type";

export class HeroConstant {
  static readonly LOOP_MS = 15000;
  static readonly STILL_MS = 12600;
  static readonly TICK_MS = 80;
  static readonly MAX_STEP_MS = 400;
  static readonly VISIBLE_THRESHOLD = 0.2;

  static readonly MOODS: MoodStep[] = [
    { window: [4300, 6300], mood: "speaking" },
    { window: [6300, 8700], mood: "listening" },
    { window: [8700, 10900], mood: "concerned" },
    { window: [10900, 14200], mood: "reassuring" },
  ];

  static readonly DISCHARGE: TimeWindow = [300, 3300];
  static readonly BOOKED_AT = 1600;
  static readonly BOOKED_DAYS = ["Day 2", "Day 7", "Day 14"];

  static readonly CALL: TimeWindow = [3300, 12600];
  static readonly RINGING: TimeWindow = [3300, 4300];
  static readonly ASK: TimeWindow = [4300, 6600];
  static readonly ANSWER: TimeWindow = [6300, 9400];

  static readonly CHECKS: CheckItem[] = [
    { at: 6400, label: "Wound", ok: true },
    { at: 6900, label: "Pain", ok: true },
    { at: 7500, label: "Fever 101°F", ok: false },
    { at: 8100, label: "Medicines", ok: true },
  ];
  static readonly CHECKS_END = 9300;

  static readonly OUTCOMES: Outcome[] = [
    { level: "green", dot: "bg-emerald-500", label: "Reassure, book next call" },
    { level: "yellow", dot: "bg-amber-400", label: "Nurse calls back ≤ 3 h" },
    { level: "red", dot: "bg-rose-400", label: "Go to the ER now" },
  ];
  static readonly OUTCOME_START = 9300;
  static readonly OUTCOME_STEP = 150;
  static readonly OUTCOME_END = 14200;
  static readonly PICK_AT = 10200;
  static readonly PICKED_LEVEL = "yellow";

  static readonly NURSE: TimeWindow = [11000, 14200];
  static readonly NURSE_CALLING_AT = 12300;

  static readonly UNDERLINE_WAVE =
    "M0 10 Q 12.5 0 25 10 T 50 10 T 75 10 T 100 10 T 125 10 T 150 10 T 175 10 T 200 10 T 225 10 T 250 10 T 275 10 T 300 10 T 325 10 T 350 10 T 375 10 T 400 10";
}
