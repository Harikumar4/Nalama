import { ResultConstant } from "@/lib/result/constant";
import type { ResultLabel } from "@/lib/result/type";

export function ResultTag({ label }: { label: ResultLabel }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 align-middle">
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${ResultConstant.TONE[label.kind]}`}>
        <span aria-hidden="true">{ResultConstant.MARK[label.kind]}</span>
        {label.text}
      </span>
      {label.tags.map((tag) => (
        <span key={tag} className="inline-flex items-center rounded-full border border-line bg-white/70 px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
          {tag}
        </span>
      ))}
    </span>
  );
}
