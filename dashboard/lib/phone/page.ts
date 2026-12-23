export type PagePhase = "checking" | "unknown" | "setup" | "ready" | "ringing" | "connecting" | "live" | "dropped" | "ended";

export type PageState = {
  phase: PagePhase;
  hospital: string;
  callId: string | null;
  endsAt: number;
  since: number;
  note: string | null;
  micDenied: boolean;
  muted: boolean;
  elapsed: number;
  asha: "listening" | "thinking" | "speaking";
  armed: boolean;
  ignored: string | null;
};
