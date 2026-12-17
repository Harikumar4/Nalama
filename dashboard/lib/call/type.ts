export type Phase = "idle" | "connecting" | "live" | "ended";

export type Kind = "sample" | "live";

export type Language = "en-IN" | "ta-IN";

export type AshaState = "listening" | "thinking" | "speaking";

export type Level = "green" | "yellow";

export type NoticeKind = "micDenied" | "connectionFailed" | "tooManyCalls" | "limitReached" | "timeUp";

export type Latency = { heard: number; thought: number; spoke: number };

export type Note = { label: string; level: Level };

/**
 * Description:
 *   One line of a call.
 *   text is what the voice says. display is what the transcript shows when it differs,
 *   for example "101" where the voice says "one hundred and one".
 *   note is what Asha noted from a patient's answer.
 */
export type Line = {
  id: string;
  who: "asha" | "patient";
  text: string;
  display?: string;
  latency?: Latency;
  note?: Note;
};

/**
 * Description:
 *   What the sample player reports back to the page while a sample call plays.
 */
export type SamplePlayerEvents = {
  onConnected: () => void;
  onState: (state: AshaState) => void;
  onLine: (line: Line) => void;
  onFinished: () => void;
};

/**
 * Description:
 *   What the live call reports back to the page while a visitor talks to Asha.
 *   onLine is called again for the same id as a line's text grows or its latency arrives.
 *   onNotice carries a known failure or a polite ending to explain to the visitor.
 */
export type LiveCallEvents = {
  onConnected: () => void;
  onState: (state: AshaState) => void;
  onLine: (line: Line) => void;
  onNotice: (kind: NoticeKind) => void;
  onEnded: () => void;
};

/**
 * Description:
 *   One message from Asha over the data channel: her reply latency, or why the call is ending.
 */
export type LiveEvent =
  | { type: "latency"; heard: number; thought: number; spoke: number }
  | { type: "time_up" }
  | { type: "limit_reached" };

/**
 * Description:
 *   The token route's reply when it succeeds.
 */
export type TokenReply = { success: true; url: string; token: string; room: string };
