import sampleEn from "@/lib/call/sampleCall.en.json";
import sampleTa from "@/lib/call/sampleCall.ta.json";
import type { AshaState, Language, Line, NoticeKind, Phase } from "@/lib/call/type";

/**
 * Description:
 *   Values for the call panel, defined once.
 *   MAX_CALL_S: the 5-minute cap on live calls.
 *   LANGUAGES: the languages both calls can be in, English first as the default.
 *   TRY_SAYING: things to say on a live call, in English.
 *   SAMPLE and CLIP_DIR: the scripted sample call per language, voiced with Asha's real
 *   Sarvam voices (public/sample/<lang>).
 *   CONNECT_DELAY_MS, PATIENT_PAUSE_MS and END_PAUSE_MS pace the sample like a real call.
 *   PATIENT_PAUSE_MS is how long the patient takes to start answering. It was 450 ms, which
 *   made the sample feel rushed next to a live call, so it is now closer to a real pause.
 *   FALLBACK_BASE_MS and FALLBACK_PER_CHAR_MS: how long a line stays when the browser blocks
 *   its audio, about as long as it would take to say.
 *   TOKEN_URL: the route that issues a LiveKit token. EVENT_TOPIC and TRANSCRIPTION_TOPIC:
 *   the data topics Asha's events and both sides' transcripts arrive on. AGENT_STATE_ATTRIBUTE
 *   and SEGMENT_ATTRIBUTE: the LiveKit attributes that carry Asha's state and a transcript
 *   segment's id. NOTICE: what the visitor reads for each known failure or polite ending.
 */
export class CallConstant {
  static readonly MAX_CALL_S = 5 * 60;
  static readonly LANGUAGES: { code: Language; label: string }[] = [
    { code: "en-IN", label: "English" },
    { code: "ta-IN", label: "தமிழ்" },
  ];
  static readonly DEFAULT_LANGUAGE: Language = "en-IN";
  static readonly TRY_SAYING = [
    "“I have a fever of 103”",
    "“My wound is bleeding”",
    "“Are you a real person?”",
  ];
  static readonly STATS = [
    { value: "~1.8 s", label: "reply time" },
    { value: "3", label: "alert levels" },
    { value: "5 min", label: "per call" },
  ];
  static readonly SAMPLE: Record<Language, Line[]> = {
    "en-IN": sampleEn.turns as Line[],
    "ta-IN": sampleTa.turns as Line[],
  };
  static readonly CLIP_DIR: Record<Language, string> = { "en-IN": "/sample/en", "ta-IN": "/sample/ta" };
  static readonly CONNECT_DELAY_MS = 1300;
  static readonly PATIENT_PAUSE_MS = 1200;
  static readonly END_PAUSE_MS = 900;
  static readonly FALLBACK_BASE_MS = 900;
  static readonly FALLBACK_PER_CHAR_MS = 55;
  static readonly IDLE_STATUS = "Care assistant · City Hospital";
  static readonly PHASE_STATUS: Record<Exclude<Phase, "idle" | "live">, string> = {
    connecting: "Connecting…",
    ended: "Call ended",
  };
  static readonly STATE_STATUS: Record<AshaState, string> = {
    listening: "Listening",
    thinking: "Thinking…",
    speaking: "Speaking",
  };
  static readonly TOKEN_URL = "/api/token";
  static readonly TOO_MANY_STATUS = 429;
  static readonly EVENT_TOPIC = "nalama.event";
  static readonly TRANSCRIPTION_TOPIC = "lk.transcription";
  static readonly AGENT_STATE_ATTRIBUTE = "lk.agent.state";
  static readonly SEGMENT_ATTRIBUTE = "lk.segment_id";
  static readonly NOTICE: Record<NoticeKind, string> = {
    micDenied: "Asha needs your microphone to talk. Allow it in your browser and try again.",
    connectionFailed: "We couldn't reach Asha just now. Please try again in a moment.",
    tooManyCalls: "Too many calls from here right now. Please try again in a few minutes.",
    limitReached: "Asha has taken all her calls for today. Try again tomorrow, or hear the sample.",
    timeUp: "Live calls last up to 5 minutes, so Asha said goodbye.",
  };
  static readonly LEVEL_TEXT = {
    green: "Green · all well so far",
    yellow: "Yellow · nurse calls back within 3 h",
  };
}
