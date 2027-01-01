import { DocumentRow } from "@/components/document/DocumentRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { DocumentConstant } from "@/lib/document/constant";
import type { TopicFiles } from "@/lib/document/type";
import { UiConstant } from "@/lib/ui/constant";

export function DocumentTopics({ topics }: { topics: TopicFiles[] }) {
  const missing = topics.filter((topic) => topic.kind !== "general" && topic.patients > 0 && topic.files.length === 0);
  const filed = topics.filter((topic) => topic.files.length > 0);
  return (
    <div className="space-y-6">
      {missing.length > 0 && (
        <section className={`${UiConstant.CARD} space-y-2`}>
          <h2 className="font-display text-xl font-bold tracking-tight">Patients here, but no file yet</h2>
          <p className="text-sm text-ink-soft">Asha has nothing specific to use for these. They are the most useful files to add next.</p>
          <ul className="space-y-1 text-sm">
            {missing.map((topic) => (
              <li key={topic.id}>
                <span className="font-semibold">{topic.name}</span> <span className="text-ink-soft">({topic.kind}, {topic.patients} {topic.patients === 1 ? "patient" : "patients"})</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {filed.length === 0 ? (
        <EmptyState title="No hospital files yet" body="Add a PDF or Word file for a surgery, a condition, or General. Asha uses them to ask the right questions." />
      ) : (
        DocumentConstant.GROUPS.map((group) => {
          const inGroup = filed.filter((topic) => topic.kind === group.kind);
          if (inGroup.length === 0) return null;
          return (
            <section key={group.kind} className="space-y-3">
              <h2 className="font-display text-xl font-bold tracking-tight">{group.title}</h2>
              {inGroup.map((topic) => (
                <div key={topic.id} className={`${UiConstant.CARD} space-y-2`}>
                  {group.kind !== "general" && <h3 className="font-semibold">{topic.name}</h3>}
                  <Notice kind="note">{topic.files.length === 1 ? "1 file" : `${topic.files.length} files`}</Notice>
                  <ul className="space-y-2">
                    {topic.files.map((file) => (
                      <DocumentRow key={file.id} file={file} patientId={null} canRemove guide={file.guide} />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          );
        })
      )}
    </div>
  );
}
