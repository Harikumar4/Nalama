import { InstructionAddForm } from "@/components/patient/InstructionAddForm";
import { InstructionItem } from "@/components/patient/InstructionItem";
import { InstructionConstant } from "@/lib/instruction/constant";
import type { InstructionItem as Item, InstructionScope } from "@/lib/instruction/type";
import { UiConstant } from "@/lib/ui/constant";

export function InstructionBox({ scope, items, patientId, canEdit }: { scope: InstructionScope; items: Item[]; patientId: string; canEdit: boolean }) {
  return (
    <section className={`${UiConstant.CARD} space-y-3`}>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">{InstructionConstant.TITLE[scope]}</h2>
        <p className="text-sm text-ink-soft">{InstructionConstant.HELP[scope]}</p>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-ink-soft">Nothing here yet.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <InstructionItem key={item.id} item={item} patientId={patientId} canRemove={canEdit} />
          ))}
        </ul>
      )}
      {canEdit && <InstructionAddForm patientId={patientId} scope={scope} />}
    </section>
  );
}
