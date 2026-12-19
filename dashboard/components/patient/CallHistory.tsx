import { Notice } from "@/components/ui/Notice";
import { PatientFormat } from "@/lib/patient/format";
import { ScheduleConstant } from "@/lib/schedule/constant";
import type { HistoryItem } from "@/lib/schedule/type";
import { UiConstant } from "@/lib/ui/constant";

export function CallHistory({ history, visible }: { history: HistoryItem[]; visible: boolean }) {
  return (
    <section className={`${UiConstant.CARD} space-y-3`}>
      <h2 className="font-display text-xl font-bold tracking-tight">Call history</h2>
      {!visible ? (
        <Notice kind="note">Call history can include what the patient said, so only the admin and this patient&apos;s own doctor and nurse can see it.</Notice>
      ) : history.length === 0 ? (
        <Notice kind="note">No calls have been made to this patient yet. Each call will be listed here once it happens.</Notice>
      ) : (
        <ul className="space-y-2">
          {history.map((call) => (
            <li key={call.id} className="flex justify-between rounded-xl border border-line bg-white/60 px-3 py-2 text-sm">
              <span>{PatientFormat.callTime(call.scheduledAt)}</span>
              <span className="text-ink-soft">{ScheduleConstant.HISTORY_LABEL[call.status] ?? call.status}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
