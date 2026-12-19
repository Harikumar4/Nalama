export class HospitalConstant {
  static readonly MAX_CALL_DAYS = 10;
  static readonly MIN_DAY = 1;
  static readonly MAX_DAY = 365;
  static readonly NAME_MAX = 120;
  static readonly CITY_MAX = 80;
  static readonly SETTINGS_PATH = "/settings";
  static readonly NOTE = "New call days and call time apply to patients added from now on. Calls already scheduled don't move.";
}
