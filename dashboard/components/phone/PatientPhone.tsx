"use client";

import { usePatientPhone } from "@/components/phone/usePatientPhone";
import { Notice } from "@/components/ui/Notice";
import { CallUtil } from "@/lib/call/util";
import { PhoneConstant } from "@/lib/phone/constant";
import type { LiveCallInfo } from "@/lib/phone/type";
import { UiConstant } from "@/lib/ui/constant";

export function PatientPhone({ patientId, firstName, ready, initial }: { patientId: string; firstName: string; ready: boolean; initial: LiveCallInfo | null }) {
  const { state, live, call, cancel, copy, renew, ask } = usePatientPhone(patientId, initial);
  const status = state.info?.call?.status ?? null;
  const open = state.info?.pageOpen ?? false;
  const clock = new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
  const label = status === "in_progress" ? `On call ${CallUtil.clock(state.seconds)}` : status ? PhoneConstant.STATUS_LABEL[status] : null;
  return (
    <section className={`${UiConstant.CARD} space-y-4`} aria-label="Call now">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Call now</h2>
        <p className="text-sm text-ink-soft">Asha rings {firstName}&apos;s own page, like a phone. It is an extra call and never replaces a scheduled one.</p>
      </div>
      <p className="flex items-center gap-2 text-sm" role="status">
        <span aria-hidden="true" className={`size-2.5 rounded-full ${open ? "bg-leaf" : "bg-ink/25"}`} />
        {open ? `${firstName}'s page is open.` : `${firstName}'s page isn't open.`}
      </p>
      {label && (
        <p className="rounded-2xl bg-leaf-tint px-4 py-3 text-sm font-semibold text-leaf" role="status" aria-live="polite">
          {label}
        </p>
      )}
      {!ready && <Notice kind="note">{PhoneConstant.MESSAGE.noTeam}</Notice>}
      <div className="flex flex-wrap gap-2">
        {ready && open && !live && !state.askHours && (
          <button type="button" className={UiConstant.BUTTON} disabled={state.busy} onClick={() => void call(false)}>
            Call now
          </button>
        )}
        {status === "ringing" && (
          <button type="button" className={UiConstant.BUTTON_DANGER} disabled={state.busy} onClick={() => void cancel()}>
            Cancel the call
          </button>
        )}
        {!(live && open) && (
          <button type="button" className={open ? UiConstant.BUTTON_SMALL : UiConstant.BUTTON} disabled={state.busy} onClick={() => void copy()}>
            {state.copied ? "Copied" : "Copy patient's link"}
          </button>
        )}
        {!state.askNewLink && (
          <button type="button" className={UiConstant.BUTTON_SMALL} disabled={state.busy || live} onClick={() => ask({ askNewLink: true })}>
            Make a new link
          </button>
        )}
      </div>
      {!open && ready && <p className="text-sm text-ink-soft">Send them their link. When their page is open, Call now appears here.</p>}
      {state.askHours && (
        <div className="space-y-2 rounded-2xl bg-sand/60 px-4 py-3 text-sm" role="alert">
          <p>It&apos;s {clock}, outside your calling hours. Call anyway?</p>
          <div className="flex gap-2">
            <button type="button" className={UiConstant.BUTTON} onClick={() => void call(true)}>
              Call anyway
            </button>
            <button type="button" className={UiConstant.BUTTON_QUIET} onClick={() => ask({ askHours: false })}>
              Not now
            </button>
          </div>
        </div>
      )}
      {state.askNewLink && (
        <div className="space-y-2 rounded-2xl bg-sand/60 px-4 py-3 text-sm" role="alert">
          <p>The old link will stop working, so {firstName} needs the new one. Make a new link?</p>
          <div className="flex gap-2">
            <button type="button" className={UiConstant.BUTTON} onClick={() => void renew()}>
              Make a new link
            </button>
            <button type="button" className={UiConstant.BUTTON_QUIET} onClick={() => ask({ askNewLink: false })}>
              Keep the old one
            </button>
          </div>
        </div>
      )}
      {state.link && <input readOnly value={state.link} aria-label="Patient's link" onFocus={(event) => event.currentTarget.select()} className="w-full rounded-xl border border-line bg-white/70 px-3 py-2 text-xs" />}
      {state.error && <Notice kind="error">{state.error}</Notice>}
    </section>
  );
}
