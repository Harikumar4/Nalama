export class GuideConstant {
  static readonly TARGET_WORDS = 200;
  static readonly MAX_CHARS = 1800;
  static readonly MAX_NAME_CHARS = 80;
  static readonly HEADING_WORDS = 10;
  static readonly HEADING_CHARS = 80;
  static readonly REPEAT_MIN_PAGES = 3;
  static readonly REPEAT_SHARE = 0.6;
  static readonly SENTENCE_END = /[.!?]["')\]]?$/;
  static readonly SENTENCE_BREAK = /(?<=[.!?]["')\]]?)\s+(?=["'(\[]?[A-Z0-9])/;
  static readonly BULLET = /^[•\-–*▪◦]\s*/;
  static readonly EMBED_PATH = "/functions/v1/embed";
  static readonly EMBED_BATCH = 4;
  static readonly EMBED_TOGETHER = 3;
  static readonly EMBED_TRIES = 3;
  static readonly EMBED_WAIT_MS = 500;
  static readonly EMBED_TIMEOUT_MS = 20000;
  static readonly VECTOR_SIZE = 384;
  static readonly VECTOR_DIGITS = 6;
  static readonly SURGERY_LIMIT = 6;
  static readonly CONDITION_LIMIT = 3;
  static readonly TOTAL_LIMIT = 10;
  static readonly MAX_PROBLEMS = 5;
  static readonly STUCK_MS = 10 * 60 * 1000;
  static readonly MESSAGE = {
    processing: "Getting ready for search…",
    stuck: "Getting this file ready for search is taking too long.",
    failed: "This file could not be made ready for search, so Asha can't use it yet.",
    busy: "This file is already being made ready. Check again in a few minutes.",
    gone: "That file isn't available to you.",
    adminOnly: "Only the hospital admin can do this.",
    dropped: "The connection dropped. Reload the page to see the latest.",
  } as const;
}

export class GuideTemplate {
  static surgery(surgery: string, day: number, problems: string[]): string[] {
    return [
      `${surgery}: day ${day} at home`,
      `${surgery}: what is common and what to watch for`,
      ...problems.slice(0, GuideConstant.MAX_PROBLEMS).map((problem) => `${surgery}: ${problem}`),
    ];
  }

  static condition(condition: string): string {
    return `${condition} after surgery`;
  }
}
