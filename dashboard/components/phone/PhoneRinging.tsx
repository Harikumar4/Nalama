"use client";

import { useEffect, useRef } from "react";
import { PhoneIcon } from "@/components/icon/PhoneIcon";
import { UiConstant } from "@/lib/ui/constant";

export function PhoneRinging({ hospital, onAnswer, onDecline }: { hospital: string; onAnswer: () => void; onDecline: () => void }) {
  const answer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    answer.current?.focus();
  }, []);
  return (
    <div role="alertdialog" aria-label={`Incoming call from ${hospital}`} className="flex flex-col gap-3">
      <button
        ref={answer}
        type="button"
        onClick={onAnswer}
        className="flex w-full items-center justify-center gap-3 rounded-full bg-leaf py-4 text-sm font-bold uppercase tracking-[0.12em] text-white transition hover:bg-leaf-bright focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-leaf"
      >
        <PhoneIcon /> Answer
      </button>
      <button type="button" onClick={onDecline} className={`${UiConstant.BUTTON_QUIET} w-full py-4`}>
        Decline
      </button>
    </div>
  );
}
