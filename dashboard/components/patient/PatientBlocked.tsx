import Link from "next/link";
import { UiConstant } from "@/lib/ui/constant";

export function PatientBlocked({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-line bg-white/60 px-6 py-12 text-center">
      <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{body}</p>
      <Link href="/patients" className={`${UiConstant.BUTTON_QUIET} mt-6`}>
        Back to patients
      </Link>
    </div>
  );
}
