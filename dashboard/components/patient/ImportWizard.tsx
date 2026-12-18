"use client";

import { ImportDone } from "@/components/patient/ImportDone";
import { ImportMapping } from "@/components/patient/ImportMapping";
import { ImportReview } from "@/components/patient/ImportReview";
import { ImportSteps } from "@/components/patient/ImportSteps";
import { ImportUpload } from "@/components/patient/ImportUpload";
import { useImportWizard } from "@/components/patient/useImportWizard";

export function ImportWizard() {
  const wizard = useImportWizard();
  return (
    <div className="space-y-5">
      <ImportSteps step={wizard.step} />
      {wizard.step === "upload" && <ImportUpload busy={wizard.busy} error={wizard.error} onFile={(file) => void wizard.read(file)} />}
      {wizard.step === "match" && wizard.sheet && (
        <ImportMapping
          sheet={wizard.sheet}
          mapping={wizard.mapping}
          busy={wizard.busy}
          error={wizard.error}
          onMatch={wizard.match}
          onTab={(name) => void wizard.switchTab(name)}
          onBack={() => wizard.setStep("upload")}
          onNext={() => void wizard.review()}
        />
      )}
      {wizard.step === "review" && wizard.preview && (
        <ImportReview
          preview={wizard.preview}
          choices={wizard.choices}
          busy={wizard.busy}
          error={wizard.error}
          onChoose={wizard.choose}
          onBack={() => wizard.setStep("match")}
          onImport={() => void wizard.save()}
        />
      )}
      {wizard.step === "done" && wizard.result && <ImportDone result={wizard.result} onAgain={wizard.restart} />}
    </div>
  );
}
