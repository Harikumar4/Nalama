export type LiveCallInfo = {
  pageOpen: boolean;
  call: {
    id: string;
    status: string;
    startedAt: string;
    answeredAt: string | null;
    endedAt: string | null;
    endReason: string | null;
    serverNow: string;
  } | null;
};

export type PhoneCheck =
  | { found: false }
  | { found: true; hospital: string; channel: string; call: PhoneCall | null };

export type PhoneCall = { id: string; status: string; secondsLeft: number; joined: boolean };

export type PhoneMode = "open" | "closing" | "peek";

export type PhoneAnswer = { answered: true; callId: string; language: string } | { answered: false; reason: "answered_elsewhere" | "ended" };

export type StaffCallResult = { ok?: boolean; error?: string; confirm?: string; link?: string; info?: LiveCallInfo };

export type PhoneGrant = { url: string; token: string; room: string };
