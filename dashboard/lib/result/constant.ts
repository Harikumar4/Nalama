import type { ResultKind } from "@/lib/result/type";

export class ResultConstant {
  static readonly LEVELS = ["green", "yellow", "red"];
  static readonly SAFETY_COUNT = 4;
  static readonly NOT_STARTED_MS = 2 * 60 * 1000;
  static readonly RUNNING_MS = 6 * 60 * 1000;
  static readonly REFRESH_MS = 4000;
  static readonly REFRESH_TIMES = 100;
  static readonly MAX_ATTEMPTS = 5;
  static readonly STALE_MS = 5 * 60 * 1000;
  static readonly SEEN_RATIO = 0.4;
  static readonly FULL_ENDINGS = ["finished", "time_limit"];
  static readonly TEXT: Record<ResultKind, string> = {
    red: "Red",
    yellow: "Yellow",
    green: "Green",
    checks_incomplete: "Checks incomplete",
    not_complete: "Not complete",
    reading: "Reading the call…",
    not_ready: "Summary not ready",
  };
  static readonly RAISED = "Raised after the call";
  static readonly UNSURE = "No problems mentioned, but not everything was checked";
  static readonly TOPIC: Record<string, string> = { wound: "Wound", pain: "Pain", fever: "Fever", medicines: "Medicines" };
  static readonly TONE: Record<ResultKind, string> = {
    red: "border-alarm/40 bg-alarm/10 text-alarm",
    yellow: "border-amber-600/40 bg-amber-100/70 text-amber-900",
    green: "border-leaf/40 bg-leaf/10 text-leaf",
    checks_incomplete: "border-ink/20 bg-sand/60 text-ink",
    not_complete: "border-ink/20 bg-sand/60 text-ink",
    reading: "border-line bg-white/70 text-ink-soft",
    not_ready: "border-line bg-white/70 text-ink-soft",
  };
  static readonly MARK: Record<ResultKind, string> = {
    red: "▲",
    yellow: "◆",
    green: "●",
    checks_incomplete: "○",
    not_complete: "○",
    reading: "…",
    not_ready: "–",
  };
  static readonly MESSAGE = {
    blocked: "Only the admin and this patient's own doctor and nurse can do this.",
    level: "Choose green, yellow or red.",
    unknown: "This call could not be found. Reload the page to see the latest.",
    cannotRead: "This call can't be read again.",
    started: "Reading the call again. This takes about a minute.",
  };
}
