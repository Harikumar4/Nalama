"use client";

import { Select } from "@/components/ui/Input";
import { choiceKey } from "@/components/patient/useImportWizard";
import type { ImportPreview } from "@/lib/patient/type";

export function ImportTopicChoices({
  preview,
  choices,
  onChoose,
}: {
  preview: ImportPreview;
  choices: Record<string, string>;
  onChoose: (kind: string, name: string, value: string) => void;
}) {
  if (preview.unknownTopics.length === 0) return null;
  return (
    <section className="space-y-3">
      <h3 className="font-display text-lg font-bold tracking-tight">New surgeries and conditions</h3>
      <p className="text-sm text-ink-soft">These names aren&apos;t in your list yet. For each one, say which you already have it matches, or add it as new. Your choice is remembered for next time.</p>
      <ul className="space-y-2">
        {preview.unknownTopics.map((topic) => {
          const existing = preview.topics.filter((item) => item.kind === topic.kind);
          return (
            <li key={choiceKey(topic.kind, topic.name)} className="grid items-center gap-2 rounded-2xl border border-line bg-white/60 px-4 py-3 md:grid-cols-[1fr_1.4fr]">
              <p className="text-sm">
                <span className="font-semibold">{topic.name}</span> <span className="text-ink-soft">({topic.kind})</span>
              </p>
              <Select
                aria-label={`What to do with ${topic.name}`}
                value={choices[choiceKey(topic.kind, topic.name)] ?? ""}
                onChange={(event) => onChoose(topic.kind, topic.name, event.target.value)}
              >
                <option value="">Choose…</option>
                <option value="new">Add &ldquo;{topic.name}&rdquo; as a new {topic.kind}</option>
                {existing.map((item) => (
                  <option key={item.id} value={item.id}>
                    Same as {item.name}
                  </option>
                ))}
              </Select>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
