import { CallAddForm } from "@/components/patient/CallAddForm";
import { CallRow } from "@/components/patient/CallRow";
import { Notice } from "@/components/ui/Notice";
import { PatientFormat } from "@/lib/patient/format";
import type { PatientCalls as PatientCallsData } from "@/lib/schedule/type";
import { UiConstant } from "@/lib/ui/constant";

export function PatientCalls({
  calls,
  patientId,
  canEdit,
  hours,
}: {
  calls: PatientCallsData;
  patientId: string;
  canEdit: boolean;
  hours: { start: string; end: string };
}) {
  return (
    <section className={`${UiConstant.CARD} space-y-4`}>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Calls coming up</h2>
        <p className="text-sm text-ink-soft">All times are India time.</p>
      </div>
      {canEdit && <CallAddForm patientId={patientId} hoursText={`${PatientFormat.clock(hours.start)} to ${PatientFormat.clock(hours.end)}`} />}
      {calls.upcoming.length === 0 ? (
        <Notice kind="note">No calls are scheduled for this patient.</Notice>
      ) : (
        <ul className="space-y-2">
          {calls.upcoming.map((call) => (
            <CallRow key={`${call.id}|${call.scheduledAt}|${call.changedAt}`} call={call} patientId={patientId} canEdit={canEdit} />
          ))}
        </ul>
      )}
      {calls.notMade.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">Not made</h3>
          <p className="text-xs text-ink-soft">These were scheduled for a time that has passed. Scheduled calls don&apos;t ring by themselves yet, so none of them happened. You can use Call now instead.</p>
          <ul className="space-y-2">
            {calls.notMade.map((call) => (
              <CallRow key={`${call.id}|${call.scheduledAt}|${call.changedAt}`} call={call} patientId={patientId} canEdit={canEdit} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
