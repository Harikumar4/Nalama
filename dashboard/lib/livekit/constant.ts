export class LiveKitConstant {
  static readonly ROOM_PREFIX = "web";
  static readonly IDENTITY_PREFIX = "visitor";
  static readonly TOKEN_TTL = "2m";
  static readonly EMPTY_TIMEOUT_S = 60;
  static readonly MAX_PARTICIPANTS = 2;
  static readonly DEFAULT_DISPATCH_NAME = "nalama";
  static readonly ENV_DISPATCH_NAME = "DISPATCH_NAME";
  static readonly CALL_ROOM_PREFIX = "call";
  static readonly CALL_IDENTITY_PREFIX = "patient";
  static readonly CALL_TOKEN_TTL = "2m";
  static readonly CALL_EMPTY_TIMEOUT_S = 120;
  static readonly CALL_DEPARTURE_TIMEOUT_S = 60;
  static readonly TOKENS_PER_WINDOW = 5;
  static readonly WINDOW_MS = 10 * 60 * 1000;
  static readonly TOKENS_PER_MINUTE = 20;
  static readonly MINUTE_MS = 60 * 1000;
  static readonly IP_HEADER = "x-forwarded-for";
  static readonly LANGUAGE_ATTRIBUTE = "nalama.language";
  static readonly LANGUAGES = ["en-IN", "ta-IN"] as const;
  static readonly ENV_URL = "LIVEKIT_URL";
  static readonly ENV_KEY = "LIVEKIT_API_KEY";
  static readonly ENV_SECRET = "LIVEKIT_API_SECRET";
}
