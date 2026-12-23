export type Phase = "idle" | "connecting" | "live" | "ended";

export type Kind = "sample" | "live";

export type Language = "en-IN" | "ta-IN";

export type AshaState = "listening" | "thinking" | "speaking";

export type Level = "green" | "yellow";

export type NoticeKind = "micDenied" | "connectionFailed" | "tooManyCalls" | "limitReached" | "timeUp" | "answeredElsewhere" | "callEnded";

export type TokenSource = (language: Language) => Promise<TokenReply>;

export type Latency = { heard: number; thought: number; spoke: number };

export type Note = { label: string; level: Level };

export type Line = {
  id: string;
  who: "asha" | "patient";
  text: string;
  display?: string;
  latency?: Latency;
  note?: Note;
};

export type SamplePlayerEvents = {
  onConnected: () => void;
  onState: (state: AshaState) => void;
  onLine: (line: Line) => void;
  onFinished: () => void;
};

export type LiveCallEvents = {
  onConnected: () => void;
  onState: (state: AshaState) => void;
  onLine: (line: Line) => void;
  onNotice: (kind: NoticeKind) => void;
  onEnded: (deleted: boolean) => void;
};

export type LiveEvent =
  | { type: "latency"; heard: number; thought: number; spoke: number }
  | { type: "time_up" }
  | { type: "limit_reached" };

export type TokenReply = { success: true; url: string; token: string; room: string };
