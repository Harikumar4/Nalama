import Link from "next/link";
import { UiConstant } from "@/lib/ui/constant";

export function PatientPager({ page, pages, search }: { page: number; pages: number; search: string }) {
  if (pages <= 1) return null;
  const href = (target: number) => {
    const query = new URLSearchParams();
    if (search) query.set("q", search);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `/patients?${text}` : "/patients";
  };
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm text-ink-soft">
      {page > 1 ? (
        <Link href={href(page - 1)} className={UiConstant.BUTTON_SMALL}>
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={UiConstant.BUTTON_SMALL}>
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
