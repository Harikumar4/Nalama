import { ResultLevelForm } from "@/components/result/ResultLevelForm";
import { ResultQuote } from "@/components/result/ResultQuote";
import { ResultRetry } from "@/components/result/ResultRetry";
import { ResultSeen } from "@/components/result/ResultSeen";
import { ResultFormat } from "@/lib/result/format";
import type { CallResult } from "@/lib/result/type";

export function ResultCard({ callId, patientId, result, own }: { callId: string; patientId: string; result: CallResult; own: boolean }) {
  const asha = ResultFormat.ashaResult(result.facts);
  const heading = "text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft";
  return (
    <div className="mt-2 space-y-3 border-t border-line pt-3">
      {own && result.unseen && <ResultSeen patientId={patientId} callId={callId} />}
      <div>
        <p className="font-display text-lg font-bold leading-snug tracking-tight text-ink">{ResultFormat.headline(result)}</p>
        {asha && <p className="mt-0.5 text-xs text-ink-soft">{asha}</p>}
      </div>
      {ResultFormat.isNotReady(result.label) && <ResultRetry key={result.attempts} patientId={patientId} callId={callId} />}
      {result.reasons.length > 0 && (
        <section aria-label="Reasons" className="space-y-2">
          <h3 className={heading}>Why</h3>
          <ol className="space-y-2">
            {result.reasons.map((reason) => (
              <li key={reason.position} className="rounded-xl border border-line bg-white/70 px-3 py-2">
                <p className="font-semibold text-ink">
                  {reason.problem} <span className="font-normal text-ink-soft">· {ResultFormat.levelName(reason.level) ?? reason.level}</span>
                </p>
                {reason.quote && (
                  <p className="mt-1 break-words">
                    <ResultQuote callId={callId} line={reason.quoteFound ? reason.line : null} quote={reason.quote} />
                    {reason.quoteEnglish && <span className="block text-ink-soft">In English: {reason.quoteEnglish}</span>}
                  </p>
                )}
                {!reason.quoteFound && <p className="mt-1 text-xs text-alarm">These words weren&apos;t found in the transcript.</p>}
                <p className="mt-1 text-ink-soft">{reason.why}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {result.notAnswered.length > 0 && (
        <section aria-label="Not answered">
          <h3 className={heading}>Not answered</h3>
          <ul className="mt-1 list-disc space-y-1 break-words pl-5 text-ink">
            {result.notAnswered.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      {result.summary && (
        <section aria-label="Summary">
          <h3 className={heading}>Summary</h3>
          <p className="mt-1 text-ink">{result.summary}</p>
        </section>
      )}
      {result.questions.length > 0 && (
        <section aria-label="The patient's questions" className="rounded-xl border border-line bg-sand/40 px-3 py-2">
          <h3 className={heading}>The patient asked</h3>
          <ul className="mt-1 space-y-1.5">
            {result.questions.map((question) => (
              <li key={question.position}>
                <p className="text-ink">{question.question}</p>
                {question.quote && (
                  <p className="break-words text-xs">
                    <ResultQuote callId={callId} line={question.line} quote={question.quote} />
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {result.notes.length > 0 && (
        <section aria-label="Added to the next call">
          <h3 className={heading}>Added to the next call</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-ink">
            {result.notes.map((note) => (
              <li key={note.id}>{note.text}</li>
            ))}
          </ul>
        </section>
      )}
      <ResultLevelForm patientId={patientId} callId={callId} current={result.facts.level} />
    </div>
  );
}
