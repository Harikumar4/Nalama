import type { InstructionConstant } from "@/lib/instruction/constant";

export type InstructionScope = (typeof InstructionConstant.SCOPES)[number];

export type InstructionItem = { id: string; text: string; createdAt: string; writerName: string | null; usedInCallId: string | null; fromCall: boolean; quote: string | null };

export type PatientInstructions = { nextCall: InstructionItem[]; everyCall: InstructionItem[]; used: InstructionItem[] };
