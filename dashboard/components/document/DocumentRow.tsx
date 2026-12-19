import { DocumentActions } from "@/components/document/DocumentActions";
import { PatientFormat } from "@/lib/patient/format";
import type { DocumentItem } from "@/lib/document/type";

export function DocumentRow({ file, patientId, canRemove }: { file: DocumentItem; patientId: string | null; canRemove: boolean }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-white/60 px-3 py-2 text-sm">
      <div className="min-w-0">
        <p className="break-words font-medium text-ink">{file.fileName}</p>
        <p className="text-xs text-ink-soft">
          {file.uploaderName ?? "A former staff member"}, {PatientFormat.callTime(file.createdAt)}
        </p>
      </div>
      <DocumentActions documentId={file.id} fileName={file.fileName} patientId={patientId} canRemove={canRemove} />
    </li>
  );
}
