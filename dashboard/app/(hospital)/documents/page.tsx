import { Suspense } from "react";
import { DocumentTopics } from "@/components/document/DocumentTopics";
import { TopicJoinForm } from "@/components/document/TopicJoinForm";
import { DocumentUpload } from "@/components/document/DocumentUpload";
import { NotAllowed } from "@/components/ui/NotAllowed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Session } from "@/lib/auth/session";
import { DocumentService } from "@/lib/document/document";

async function DocumentsContent() {
  const session = await Session.adminPage();
  if (!session) return <NotAllowed />;
  const topics = await DocumentService.coverage(session.db);
  return (
    <div className="space-y-6">
      <PageHeader title="Documents" subtitle="The hospital's own guidance. Asha uses these to decide what to ask each patient." />
      <DocumentUpload target={{ kind: "hospital" }} topics={topics.map((topic) => ({ id: topic.id, kind: topic.kind, name: topic.name }))} />
      <DocumentTopics topics={topics} />
      <TopicJoinForm topics={topics} />
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-soft">Loading documents…</p>}>
      <DocumentsContent />
    </Suspense>
  );
}
