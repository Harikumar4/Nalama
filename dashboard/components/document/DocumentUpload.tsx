"use client";

import { useState } from "react";
import { useDocumentUpload } from "@/components/document/useDocumentUpload";
import { Input, Select } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { DocumentConstant } from "@/lib/document/constant";
import type { TopicPick, UploadTarget } from "@/lib/document/type";
import type { TopicOption } from "@/lib/patient/type";
import { UiConstant } from "@/lib/ui/constant";

export function DocumentUpload({ target, topics }: { target: UploadTarget; topics: TopicOption[] | null }) {
  const [choice, setChoice] = useState("");
  const choose =
    topics === null
      ? null
      : (form: FormData): TopicPick | null => {
          const value = String(form.get("topic") ?? "");
          if (value.startsWith("id:")) return { topicId: value.slice(3) };
          const name = String(form.get("newName") ?? "").trim();
          if (value === "new:surgery" && name) return { newKind: "surgery", newName: name };
          if (value === "new:condition" && name) return { newKind: "condition", newName: name };
          return null;
        };
  const { busy, step, error, done, submit } = useDocumentUpload(target, choose, () => setChoice(""));
  const named = (kind: string) => topics?.filter((topic) => topic.kind === kind) ?? [];
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-white/50 p-4">
      <p className="text-xs text-ink-soft">
        {DocumentConstant.DEMO_NOTE} PDF or Word (.docx), English, up to 10 MB.
      </p>
      {topics !== null && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] font-semibold">
            This file is for
            <Select name="topic" value={choice} onChange={(event) => setChoice(event.target.value)} disabled={busy} className="mt-1.5">
              <option value="">Choose one…</option>
              {named("general").map((topic) => (
                <option key={topic.id} value={`id:${topic.id}`}>
                  General (every patient)
                </option>
              ))}
              <optgroup label="Surgeries">
                {named("surgery").map((topic) => (
                  <option key={topic.id} value={`id:${topic.id}`}>
                    {topic.name}
                  </option>
                ))}
                <option value="new:surgery">Add a new surgery…</option>
              </optgroup>
              <optgroup label="Conditions">
                {named("condition").map((topic) => (
                  <option key={topic.id} value={`id:${topic.id}`}>
                    {topic.name}
                  </option>
                ))}
                <option value="new:condition">Add a new condition…</option>
              </optgroup>
            </Select>
          </label>
          {choice.startsWith("new:") && (
            <label className="block text-[13px] font-semibold">
              Name of the new {choice.slice(4)}
              <Input name="newName" maxLength={120} required disabled={busy} className="mt-1.5" />
            </label>
          )}
        </div>
      )}
      <label className="block text-[13px] font-semibold">
        File
        <input type="file" name="file" accept={DocumentConstant.ACCEPT} disabled={busy} className="mt-1.5 block w-full text-sm" />
      </label>
      <Notice kind="error">{error}</Notice>
      <Notice kind="success">{done}</Notice>
      <button type="submit" disabled={busy} aria-busy={busy} className={UiConstant.BUTTON}>
        {busy ? step : "Upload"}
      </button>
    </form>
  );
}
