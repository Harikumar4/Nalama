/**
 * Description:
 *   Values for issuing LiveKit tokens, defined once.
 *   ROOM_PREFIX: every web call gets a fresh room named with this prefix and a random id.
 *   IDENTITY_PREFIX: the visitor's participant identity.
 *   TOKEN_TTL: how long the token stays valid. Only the join needs it, which takes a second,
 *   and a token that stays valid lets the same visitor rejoin the emptied room and dispatch a
 *   fresh Asha each time, so it is kept short.
 *   EMPTY_TIMEOUT_S: the room closes this soon after the last participant leaves.
 *   MAX_PARTICIPANTS: the visitor and Asha.
 *   DISPATCH_NAME: the name Asha's agent server registers under. Fixed and separate from the
 *   name she says, so renaming her never breaks dispatch. Must match DispatchName in
 *   agent/config/constants.py.
 *   TOKENS_PER_WINDOW and WINDOW_MS: how many tokens one visitor may take in one window.
 *   TOKENS_PER_MINUTE: how many tokens the whole page hands out per minute, a guard against
 *   bots draining the voice keys once the page is public.
 *   LANGUAGE_ATTRIBUTE: the attribute on the visitor's token that tells Asha the call
 *   language. LANGUAGES: the codes the route accepts, matching the agent's LanguageConstant.
 */
export class LiveKitConstant {
  static readonly ROOM_PREFIX = "web";
  static readonly IDENTITY_PREFIX = "visitor";
  static readonly TOKEN_TTL = "2m";
  static readonly EMPTY_TIMEOUT_S = 60;
  static readonly MAX_PARTICIPANTS = 2;
  static readonly DISPATCH_NAME = "nalama";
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
