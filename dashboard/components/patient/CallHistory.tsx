import { Notice } from "@/components/ui/Notice";
import { CallHistoryRow } from "@/components/patient/CallHistoryRow";
import { ResultWatch } from "@/components/result/ResultWatch";
import { ResultFormat } from "@/lib/result/format";
import type { HistoryItem } from "@/lib/schedule/type";
import { UiConstant } from "@/lib/ui/constant";

export function CallHistory({ history, visible, patientId, own }: { history: HistoryItem[]; visible: boolean; patientId: string; own: boolean }) {
  const newest = history.find((call) => call.result !== null)?.id ?? null;
  const reading = history.some((call) => call.result !== null && ResultFormat.isReading(call.result.label));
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
            <CallHistoryRow key={call.id} call={call} open={call.id === newest} patientId={patientId} own={own} />
          ))}
        </ul>
      )}
      {visible && reading && <ResultWatch />}
    </section>
  );
}
