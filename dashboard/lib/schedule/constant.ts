export class ScheduleConstant {
  static readonly TIME_ZONE = "Asia/Kolkata";
  static readonly OFFSET = "+05:30";
  static readonly OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
  static readonly DAY_MS = 24 * 60 * 60 * 1000;
  static readonly MAX_DAY = 365;
  static readonly WHEN_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
  static readonly MIN_YEAR = 2000;
  static readonly MAX_YEAR = 2100;
  static readonly PAGE_ROWS = 1000;
  static readonly HISTORY_LABEL: Record<string, string> = {
    ringing: "Ringing",
    in_progress: "In progress",
    completed: "Completed",
    missed: "Missed",
    declined: "Declined",
    failed: "Failed",
    cancelled: "Cancelled",
  };
  static readonly END_REASON: Record<string, string> = {
    patient_hung_up: "Patient hung up",
    finished: "Finished",
    silent: "Patient stopped answering",
    time_limit: "Reached the time limit",
    dropped: "Connection dropped",
    opted_out: "Patient asked not to be called",
    error: "Something went wrong on our side",
  };
  static readonly TRIGGER_LABEL: Record<string, string> = {
    call_now: "Call now",
    schedule: "Scheduled",
    retry: "Retry",
  };
  static readonly MESSAGE = {
    past: "Choose a time that hasn't passed yet.",
    hours: "Choose a time inside your hospital's calling hours.",
    double: "This patient already has a call at that time.",
    sameTime: "That is the time the call already has.",
    notAttached: "You can change calls only for patients who are attached to you.",
    gone: "Someone cancelled this call while you had the page open. Nothing was changed. Reload the page to see the latest.",
    unknown: "This call could not be found. Reload the page to see the latest.",
    blocked: "You're not allowed to change this call.",
  };
}
