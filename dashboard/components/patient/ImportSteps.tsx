import type { ImportStep } from "@/components/patient/useImportWizard";

const LABELS: { step: ImportStep; label: string }[] = [
  { step: "upload", label: "Upload" },
  { step: "match", label: "Match columns" },
  { step: "review", label: "Check" },
  { step: "done", label: "Done" },
];

export function ImportSteps({ step }: { step: ImportStep }) {
  const at = LABELS.findIndex((item) => item.step === step);
  return (
    <ol className="flex flex-wrap gap-2 text-xs font-bold uppercase tracking-[0.08em]" aria-label="Import steps">
      {LABELS.map((item, i) => (
        <li
          key={item.step}
          aria-current={i === at ? "step" : undefined}
          className={`rounded-full px-3 py-1 ${i === at ? "bg-ink text-paper" : i < at ? "bg-leaf-tint text-leaf" : "bg-sand/60 text-ink-soft"}`}
        >
          {i + 1}. {item.label}
        </li>
      ))}
    </ol>
  );
}
