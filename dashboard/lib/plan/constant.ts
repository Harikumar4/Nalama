export class PlanConstant {
  static readonly MODEL = "claude-sonnet-5-6";
  static readonly PROMPT = "plan-1";
  static readonly EFFORT = "medium";
  static readonly MAX_TOKENS = 16000;
  static readonly TIMEOUT_MS = 120000;
  static readonly SDK_RETRIES = 1;
  static readonly TRIES = 2;
  static readonly REWRITES = 2;
  static readonly ENV_API_KEY = "ANTHROPIC_API_KEY";
  static readonly LIMIT = 8;
  static readonly MAX_QUESTION = 200;
  static readonly MAX_OWN_CHARS = 60000;
  static readonly STUCK_MS = 5 * 60 * 1000;
  static readonly DAY_DRIFT = 2;
  static readonly TIME_ZONE = "Asia/Kolkata";
  static readonly TOPICS = ["wound", "pain", "fever", "medicines"] as const;
  static readonly SAFETY = { wound: "How is the wound?", pain: "How is the pain?", fever: "Have you had any fever?", medicines: "Are you taking your medicines?" } as const;
  static readonly ANSWER_SOURCES = ["note", "last_call", "safety", "file", "passage"] as const;
  static readonly ORDER = ["instruction", "last_call", "basic", "document"] as const;
  static readonly MESSAGE = {
    blocked: "Only the admin and the patient's own doctor and nurse can change these questions.",
    gone: "That question has changed. Reload the page to see the latest.",
    notReady: "The questions are still being written. Try again in a moment.",
    live: "A call is going on. The questions can be changed when it ends.",
    text: "Write a question of up to 200 characters.",
  } as const;
}
