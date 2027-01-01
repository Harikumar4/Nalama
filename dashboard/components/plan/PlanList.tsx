"use client";

import { useRef } from "react";
import { PlanScreen } from "@/components/plan/constant";
import { PlanAddForm } from "@/components/plan/PlanAddForm";
import { PlanItem } from "@/components/plan/PlanItem";
import { PlanRemoved } from "@/components/plan/PlanRemoved";
import { usePlanAction } from "@/components/plan/usePlanAction";
import { Notice } from "@/components/ui/Notice";
import { addQuestion, changeQuestion, removeQuestion, undoQuestion } from "@/lib/plan/action";
import type { PlanQuestion, PlanResult } from "@/lib/plan/type";

export function PlanList({ patientId, questions, removed }: { patientId: string; questions: PlanQuestion[]; removed: PlanQuestion[] }) {
  const { busy, error, message, run } = usePlanAction();
  const status = useRef<HTMLDivElement>(null);

  async function move(action: () => Promise<PlanResult>, done: string): Promise<void> {
    if (await run(action, done)) status.current?.focus();
  }

  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {questions.map((question, index) => (
          <PlanItem
            key={question.id}
            question={question}
            number={index + 1}
            busy={busy}
            onChange={(text) => run(() => changeQuestion(patientId, question.id, text), PlanScreen.MESSAGE.changed)}
            onRemove={() => void move(() => removeQuestion(patientId, question.id), PlanScreen.MESSAGE.removed)}
            onUndo={() => void move(() => undoQuestion(patientId, question.id), PlanScreen.MESSAGE.undone)}
          />
        ))}
      </ol>
      <div ref={status} tabIndex={-1} className={`rounded-2xl ${PlanScreen.FOCUS}`}>
        <Notice kind="error">{error}</Notice>
        <Notice kind="success">{message}</Notice>
      </div>
      <PlanAddForm busy={busy} onAdd={(text) => run(() => addQuestion(patientId, text), PlanScreen.MESSAGE.added)} />
      <PlanRemoved removed={removed} busy={busy} onUndo={(id) => void move(() => undoQuestion(patientId, id), PlanScreen.MESSAGE.undone)} />
    </div>
  );
}
