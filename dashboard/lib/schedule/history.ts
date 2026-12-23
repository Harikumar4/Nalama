import { PatientFormat } from "@/lib/patient/format";
import { ScheduleConstant } from "@/lib/schedule/constant";
import type { HistoryItem } from "@/lib/schedule/type";

export class HistoryFormat {
  static title(call: HistoryItem): string {
    return PatientFormat.callTime(call.startedAt);
  }

  static status(call: HistoryItem): string {
    return ScheduleConstant.HISTORY_LABEL[call.status] ?? call.status;
  }

  static who(call: HistoryItem): string {
    if (call.trigger !== "call_now") return ScheduleConstant.TRIGGER_LABEL[call.trigger] ?? call.trigger;
    if (call.startedByName) return `Call now, started by ${call.startedByName}`;
    return call.hasStarter ? "Call now, started by a former staff member" : "Call now";
  }

  static duration(call: HistoryItem): string | null {
    if (!call.answeredAt || !call.endedAt) return null;
    const seconds = Math.max(0, Math.round((new Date(call.endedAt).getTime() - new Date(call.answeredAt).getTime()) / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  static ending(call: HistoryItem): string | null {
    return call.endReason ? (ScheduleConstant.END_REASON[call.endReason] ?? call.endReason) : null;
  }

  static language(call: HistoryItem): string | null {
    if (call.language === "ta") return "Tamil";
    if (call.language === "en") return "English";
    return null;
  }

  static seconds(milliseconds: number | null): string {
    return milliseconds === null ? "–" : `${(milliseconds / 1000).toFixed(1)} s`;
  }
}
