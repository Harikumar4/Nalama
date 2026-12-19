import { DocumentRow } from "@/components/document/DocumentRow";
import { DocumentUpload } from "@/components/document/DocumentUpload";
import { Notice } from "@/components/ui/Notice";
import { DocumentConstant } from "@/lib/document/constant";
import type { DocumentItem, FileSelection } from "@/lib/document/type";
import { UiConstant } from "@/lib/ui/constant";

export function PatientDocuments({
  selection,
  own,
  canSeeOwn,
  canEdit,
  patientId,
}: {
  selection: FileSelection;
  own: DocumentItem[];
  canSeeOwn: boolean;
  canEdit: boolean;
  patientId: string;
}) {
  return (
    <section className={`${UiConstant.CARD} space-y-5`}>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">Files Asha will use</h2>
        <p className="text-sm text-ink-soft">The hospital&apos;s files that match this patient, then the patient&apos;s own documents.</p>
      </div>
      <div className="space-y-2">
        <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">Surgery: {selection.surgery.name}</h3>
        {selection.basicOnly ? (
          <Notice kind="note">{DocumentConstant.BASIC_ONLY}</Notice>
        ) : (
          <>
            {selection.surgery.usingGeneral && <p className="text-xs text-ink-soft">No file for this surgery, so the General files are used.</p>}
            <ul className="space-y-2">
              {selection.surgery.files.map((file) => (
                <DocumentRow key={file.id} file={file} patientId={null} canRemove={false} />
              ))}
            </ul>
          </>
        )}
      </div>
      {selection.conditions.map((condition) => (
        <div key={condition.name} className="space-y-2">
          <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">Condition: {condition.name}</h3>
          {condition.files.length === 0 ? (
            <p className="text-sm text-ink-soft">There is no file for this condition.</p>
          ) : (
            <ul className="space-y-2">
              {condition.files.map((file) => (
                <DocumentRow key={file.id} file={file} patientId={null} canRemove={false} />
              ))}
            </ul>
          )}
        </div>
      ))}
      <div className="space-y-2">
        <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">This patient&apos;s own documents</h3>
        {!canSeeOwn ? (
          <Notice kind="note">A patient&apos;s own documents can be seen only by the admin and this patient&apos;s own doctor and nurse.</Notice>
        ) : (
          <>
            {own.length === 0 ? (
              <p className="text-sm text-ink-soft">No documents have been added for this patient.</p>
            ) : (
              <ul className="space-y-2">
                {own.map((file) => (
                  <DocumentRow key={file.id} file={file} patientId={patientId} canRemove={canEdit} />
                ))}
              </ul>
            )}
            {canEdit && <DocumentUpload target={{ kind: "patient", patientId }} topics={null} />}
          </>
        )}
      </div>
    </section>
  );
}
