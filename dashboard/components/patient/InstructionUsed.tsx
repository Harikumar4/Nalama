import { InstructionItem } from "@/components/patient/InstructionItem";
import type { InstructionItem as Item } from "@/lib/instruction/type";
import { UiConstant } from "@/lib/ui/constant";

export function InstructionUsed({ items, patientId }: { items: Item[]; patientId: string }) {
  if (items.length === 0) return null;
  return (
    <section className={`${UiConstant.CARD} space-y-3`}>
      <h2 className="font-display text-xl font-bold tracking-tight">Used before</h2>
      <p className="text-sm text-ink-soft">Notes Asha has already asked about on a call.</p>
      <ul className="space-y-2">
        {items.map((item) => (
          <InstructionItem key={item.id} item={item} patientId={patientId} canRemove={false} />
        ))}
      </ul>
    </section>
  );
}
