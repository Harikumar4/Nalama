import type { DocumentItem, FileSelection } from "@/lib/document/type";

export class DocumentSelection {
  static choose(
    surgery: { id: string; name: string },
    conditions: { id: string; name: string }[],
    files: DocumentItem[],
    general: { id: string } | null,
  ): FileSelection {
    const own = files.filter((file) => file.topicId === surgery.id);
    const fallback = general ? files.filter((file) => file.topicId === general.id) : [];
    const used = own.length > 0 ? own : fallback;
    return {
      surgery: { name: surgery.name, files: used, usingGeneral: own.length === 0 && fallback.length > 0 },
      basicOnly: used.length === 0,
      conditions: conditions.map((condition) => ({ name: condition.name, files: files.filter((file) => file.topicId === condition.id) })),
    };
  }
}
