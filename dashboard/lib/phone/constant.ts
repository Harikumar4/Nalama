export class PhoneConstant {
  static readonly FLAG = "HOSPITAL_CALLS";
  static readonly FLAG_ON = "on";
  static readonly PAGE_PATH = "/call";
  static readonly API_PATH = "/api/phone";
  static readonly RING_EVENT = "check";
  static readonly REALTIME_PATH = "/realtime/v1/api/broadcast";
  static readonly PAGE_TITLE = "Nalama · Incoming call";
  static readonly CHECK_MS = 3000;
  static readonly STAFF_LIVE_MS = 3000;
  static readonly STAFF_IDLE_MS = 20000;
  static readonly RETURN_WINDOW_MS = 35000;
  static readonly JOIN_WAIT_MS = 30000;
  static readonly REQUEST_TIMEOUT_MS = 8000;
  static readonly HANG_UP_TIMEOUT_MS = 3000;
  static readonly CHECK_RETRY_MS = 3000;
  static readonly COPY_RESET_MS = 2500;
  static readonly RING_SECONDS_MAX = 30;
  static readonly RING_BEEP_MS = 1000;
  static readonly RING_PERIOD_MS = 2200;
  static readonly VIBRATE_PATTERN = [600, 400, 600, 400];
  static readonly TITLE_BLINK_MS = 900;
  static readonly LOCK_NAME = "nalama-phone-open";
  static readonly TOKEN_MAX = 200;
  static readonly LIVE_STATUSES = ["ringing", "in_progress"];
  static readonly STATUS_LABEL: Record<string, string> = {
    ringing: "Ringing",
    in_progress: "On call",
    completed: "Completed",
    missed: "Missed. The patient didn't answer.",
    declined: "Declined by the patient",
    cancelled: "Cancelled",
    failed: "Failed. The call could not be connected.",
  };
  static readonly MESSAGE = {
    unknownLink: "This link isn't working. Ask your hospital for a new one.",
    notAllowed: "You're not allowed to call this patient.",
    noTeam: "Attach a doctor and a nurse to this patient before calling.",
    blocked: "This number is blocked, so Nalama won't call it.",
    live: "A call to this patient is already ringing or going on.",
    hospitalLimit: "Your hospital has used its Call now calls for today. Try again tomorrow.",
    dailyLimit: "Nalama has reached its Call now limit for today. Try again tomorrow.",
    off: "Calling isn't switched on yet.",
    badRequest: "That request wasn't understood.",
    ended: "This call has ended.",
    dropped: "The connection was lost. You can return to the call.",
    going: "A call is going on. You can return to it.",
    ashaAbsent: "Asha couldn't join the call. Please try again later.",
    actionFailed: "That didn't work. Check your connection and try again.",
    copyFailed: "Your browser didn't allow copying. Copy the link below.",
    answeredElsewhere: "This call was answered on another page.",
  };

  static enabled(): boolean {
    return process.env[PhoneConstant.FLAG] === PhoneConstant.FLAG_ON;
  }
}
