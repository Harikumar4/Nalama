import type { PlanSource } from "@/lib/plan/type";

export class PlanScreen {
  static readonly REFRESH_MS = 4000;
  static readonly REFRESH_TIMES = 45;
  static readonly MAX_LENGTH = 200;
  static readonly TAG_STYLE = "rounded-full border border-line bg-white/70 px-2 py-0.5 text-xs font-semibold text-ink-soft";
  static readonly FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf";
  static readonly TAG: Record<PlanSource, string> = {
    basic: "Safety",
    instruction: "Staff note",
    last_call: "From last call",
    document: "Hospital file",
    staff: "Added by staff",
  };
  static readonly MESSAGE = {
    basic: "If a call starts now, Asha will still ask the safety questions and the staff notes.",
    writing: "Asha's questions are being written. This updates by itself.",
    slow: "This is taking longer than usual. Reload the page in a minute.",
    failed: "The questions couldn't be written.",
    stuck: "Writing the questions has stopped.",
    leftOut: "Some of this patient's files were too long to use in full.",
    noGuides: "Hospital guides couldn't be searched, so no questions come from them.",
    dropped: "Couldn't reach the server. Check your connection and try again.",
    refused: "That didn't work. Try again.",
    added: "Question added.",
    changed: "Question changed.",
    removed: "Question removed.",
    undone: "Undone.",
    started: "Started. This updates by itself.",
  };
}
