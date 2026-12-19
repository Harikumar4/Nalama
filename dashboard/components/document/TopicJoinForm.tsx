"use client";

import { useState } from "react";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Input";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { FormState } from "@/lib/auth/type";
import type { TopicFiles } from "@/lib/document/type";
import { joinTopics } from "@/lib/topic/action";
import { UiConstant } from "@/lib/ui/constant";

export function TopicJoinForm({ topics }: { topics: TopicFiles[] }) {
  const [state, setState] = useState<FormState>({});
  const [dropId, setDropId] = useState("");
  const [keepId, setKeepId] = useState("");
  const [asking, setAsking] = useState(false);
  const joinable = topics.filter((topic) => topic.kind !== "general");
  const drop = joinable.find((topic) => topic.id === dropId);
  const keep = joinable.find((topic) => topic.id === keepId);
  const options = joinable.filter((topic) => !drop || topic.kind === drop.kind);
  const ready = Boolean(drop && keep && drop.id !== keep.id && drop.kind === keep.kind);
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  if (joinable.length < 2 && !state.ok) return null;
  return (
    <form
      action={async (form) => {
        const result = await joinTopics({}, form);
        setState(result);
        setAsking(false);
        if (result.ok) {
          setDropId("");
          setKeepId("");
        }
      }}
      className={`${UiConstant.CARD} space-y-4`}
    >
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Two names for the same thing?</h2>
        <p className="mt-1 text-sm text-ink-soft">If patients came in as &ldquo;TKR&rdquo; and your file is for &ldquo;Knee replacement&rdquo;, say they are the same. The old name is remembered for the next import.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-[13px] font-semibold text-ink">This name</span>
          <Select
            name="dropId"
            value={dropId}
            onChange={(event) => {
              setDropId(event.target.value);
              setKeepId("");
              setAsking(false);
            }}
            className="mt-1.5"
          >
            <option value="">Choose one…</option>
            {joinable.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name} ({topic.kind})
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="text-[13px] font-semibold text-ink">is the same as</span>
          <Select
            name="keepId"
            value={keepId}
            onChange={(event) => {
              setKeepId(event.target.value);
              setAsking(false);
            }}
            disabled={!drop}
            className="mt-1.5"
          >
            <option value="">Choose one…</option>
            {options
              .filter((topic) => topic.id !== dropId)
              .map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.name}
                </option>
              ))}
          </Select>
        </label>
      </div>
      {ready && drop && keep && !asking && (
        <button type="button" className={UiConstant.BUTTON_QUIET} onClick={() => setAsking(true)}>
          Join these names…
        </button>
      )}
      {ready && drop && keep && asking && (
        <div className="space-y-3">
          <Notice kind="note">
            {`"${drop.name}" has ${plural(drop.patients, "patient")} and ${plural(drop.files.length, "file")}. They will all move to "${keep.name}", and "${drop.name}" will be removed. This can't be undone.`}
          </Notice>
          <div className="flex flex-wrap gap-2">
            <SubmitButton pendingLabel="Joining…">Yes, join them</SubmitButton>
            <button type="button" className={UiConstant.BUTTON_QUIET} onClick={() => setAsking(false)}>
              Keep them apart
            </button>
          </div>
        </div>
      )}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.ok && <Notice kind="success">{state.message}</Notice>}
    </form>
  );
}
