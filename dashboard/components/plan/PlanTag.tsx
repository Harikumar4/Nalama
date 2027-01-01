import { PlanScreen } from "@/components/plan/constant";
import { PlanScreenUtil } from "@/components/plan/util";
import type { PlanQuestion } from "@/lib/plan/type";

export function PlanTag({ question }: { question: PlanQuestion }) {
  const tag = PlanScreenUtil.tag(question);
  const safety = PlanScreenUtil.isSafety(question) && question.source !== "basic" && <span className={PlanScreen.TAG_STYLE}>{PlanScreen.TAG.basic}</span>;
  if (!question.passage) {
    return (
      <p className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className={PlanScreen.TAG_STYLE}>{tag}</span>
        {safety}
      </p>
    );
  }
  return (
    <details className="min-w-0 flex-1 basis-48">
      <summary className={`w-fit max-w-full cursor-pointer break-words ${PlanScreen.TAG_STYLE} ${PlanScreen.FOCUS}`}>
        {tag}
        <span className="sr-only">, show the passage</span>
      </summary>
      {safety && <p className="mt-1.5">{safety}</p>}
      <blockquote className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-line bg-sand/40 px-3 py-2 text-xs text-ink">{question.passage}</blockquote>
    </details>
  );
}
