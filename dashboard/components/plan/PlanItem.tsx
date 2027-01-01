"use client";

import { useEffect, useRef, useState } from "react";
import { PlanScreen } from "@/components/plan/constant";
import { PlanTag } from "@/components/plan/PlanTag";
import { PlanScreenUtil } from "@/components/plan/util";
import type { PlanQuestion } from "@/lib/plan/type";
import { UiConstant } from "@/lib/ui/constant";

export function PlanItem({
  question,
  number,
  busy,
  onChange,
  onRemove,
  onUndo,
}: {
  question: PlanQuestion;
  number: number;
  busy: boolean;
  onChange: (text: string) => Promise<boolean>;
  onRemove: () => void;
  onUndo: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (editing) {
      opened.current = true;
      field.current?.focus();
    } else if (opened.current) {
      opened.current = false;
      change.current?.focus();
    }
  }, [editing]);

  async function save(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const text = (field.current?.value ?? "").trim();
    if (!text) return;
    if (text === question.question || (await onChange(text))) setEditing(false);
  }

  return (
    <li className="rounded-xl border border-line bg-white/60 px-3 py-2 text-sm">
      {editing ? (
        <form onSubmit={save} className="space-y-2" onKeyDown={(event) => event.key === "Escape" && setEditing(false)}>
          <label className="block">
            <span className="text-[13px] font-semibold text-ink">Question {number}</span>
            <textarea ref={field} name="text" required maxLength={PlanScreen.MAX_LENGTH} rows={2} defaultValue={question.question} className={`${UiConstant.CONTROL} mt-1.5 min-h-20`} />
          </label>
          <div className="flex flex-wrap gap-1.5">
            <button type="submit" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-busy={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
            <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="break-words text-ink">
            <span className="mr-1.5 font-semibold text-ink-soft">{number}.</span>
            {question.question}
          </p>
          {question.state === "changed" && question.original && (
            <p className="mt-1 break-words text-xs text-ink-soft">
              Changed by staff. It was: <q>{question.original}</q>
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap items-start justify-between gap-2">
            <PlanTag question={question} />
            <div className="flex flex-wrap gap-1.5">
              <button ref={change} type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-label={`Change question ${number}`} onClick={() => setEditing(true)}>
                Change
              </button>
              {question.state === "changed" && (
                <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-label={`Undo the change to question ${number}`} onClick={onUndo}>
                  Undo
                </button>
              )}
              {!PlanScreenUtil.isSafety(question) && (
                <button type="button" className={UiConstant.BUTTON_SMALL} disabled={busy} aria-label={`Remove question ${number}`} onClick={onRemove}>
                  Remove
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </li>
  );
}
