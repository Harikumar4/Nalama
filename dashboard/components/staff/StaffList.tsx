import { StaffActions } from "@/components/staff/StaffActions";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OpenInvite, StaffMember } from "@/lib/invite/type";
import { ShellConstant } from "@/lib/shell/constant";
import { UiConstant } from "@/lib/ui/constant";

export function StaffList({ staff, invites, selfId }: { staff: StaffMember[]; invites: OpenInvite[]; selfId: string }) {
  const others = staff.filter((member) => member.role !== "admin");
  return (
    <div className="space-y-6">
      <section className={UiConstant.CARD}>
        <h2 className="font-display text-xl font-bold tracking-tight">People</h2>
        {others.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No doctors or nurses yet" body="Make an invite link and share it. Patients can't be called until each has a doctor and a nurse." />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {staff.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {member.fullName}
                    {!member.isActive && (
                      <span className="ml-2 rounded-md bg-ink/8 px-1.5 py-0.5 text-[11px] font-semibold text-ink-soft">Switched off</span>
                    )}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {ShellConstant.ROLE_LABEL[member.role]} · @{member.username}
                  </p>
                </div>
                {member.id !== selfId && member.role !== "admin" && member.isActive && <StaffActions staffId={member.id} name={member.fullName} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={UiConstant.CARD}>
        <h2 className="font-display text-xl font-bold tracking-tight">Open links</h2>
        {invites.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">No unused links. A link disappears from here once it is used or expires.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line text-sm">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  <span className="font-semibold">{invite.fullName}</span>{" "}
                  <span className="text-ink-soft">
                    · {invite.purpose === "join" ? `join as ${invite.role}` : "password reset"}
                  </span>
                </span>
                <span className="text-xs text-ink-soft">
                  expires {new Date(invite.expiresAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
