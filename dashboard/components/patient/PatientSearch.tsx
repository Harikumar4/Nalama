import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { UiConstant } from "@/lib/ui/constant";

export function PatientSearch({ search }: { search: string }) {
  return (
    <form action="/patients" method="get" role="search" className="flex flex-wrap gap-2">
      <div className="min-w-0 flex-1 sm:max-w-sm">
        <Input type="search" name="q" defaultValue={search} placeholder="Search by name or phone" aria-label="Search patients by name or phone" maxLength={60} />
      </div>
      <button type="submit" className={UiConstant.BUTTON_QUIET}>
        Search
      </button>
      {search && (
        <Link href="/patients" className={UiConstant.BUTTON_QUIET}>
          Clear
        </Link>
      )}
    </form>
  );
}
