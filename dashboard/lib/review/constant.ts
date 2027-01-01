export class ReviewConstant {
  static readonly MODEL = "claude-sonnet-5-6";
  static readonly PROMPT = "review-2";
  static readonly EFFORT = "medium";
  static readonly MAX_TOKENS = 16000;
  static readonly TIMEOUT_MS = 60000;
  static readonly SDK_RETRIES = 1;
  static readonly TRIES = 2;
  static readonly ENV_API_KEY = "ANTHROPIC_API_KEY";
  static readonly ENV_SECRET = "REVIEW_SECRET";
  static readonly BEARER = "Bearer ";
  static readonly NO_PROBLEMS = "No problems mentioned";
  static readonly LEVELS = ["green", "yellow", "red"] as const;
  static readonly TOPICS = ["wound", "pain", "fever", "medicines"] as const;
  static readonly LANGUAGE: Record<string, string> = { ta: "Tamil", en: "English", hi: "Hindi" };
  static readonly NOT_RECORDED = "not recorded";
  static readonly UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  static readonly LIMIT = { headline: 120, summary: 600, symptom: 120, reason: 300, quote: 500, question: 300, askNext: 200, problems: 20, questions: 20, planned: 60 } as const;
  static readonly MESSAGE = { refused: "This request is not allowed.", badRequest: "The request needs a call id.", accepted: "The review has started." } as const;
}
