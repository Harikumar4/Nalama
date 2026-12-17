import { PhoneIcon } from "@/components/icon/PhoneIcon";
import { PlayIcon } from "@/components/icon/PlayIcon";
import { CallConstant } from "@/lib/call/constant";
import type { Language, NoticeKind } from "@/lib/call/type";

/**
 * Description:
 *   The two ways to start: hear the sample call or call Asha live, with a language switch that
 *   applies to both. Shows a notice when a live call couldn't start, for example because the
 *   microphone was refused.
 * Args:
 *   language: the language the next call, sample or live, will be in.
 *   notice: the failure to explain, if any.
 *   onLanguage: picks the call language.
 *   onSample: starts the sample call.
 *   onLive: starts the live call.
 * Returns:
 *   The start buttons and the note under them.
 */
export function CallStart({
  language,
  notice,
  onLanguage,
  onSample,
  onLive,
}: {
  language: Language;
  notice: NoticeKind | null;
  onLanguage: (language: Language) => void;
  onSample: () => void;
  onLive: () => void;
}) {
  return (
    <div className="mt-7 space-y-5">
      <div className="flex items-center justify-center gap-2" role="radiogroup" aria-label="Call language">
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Language</span>
        {CallConstant.LANGUAGES.map((option) => (
          <button
            key={option.code}
            role="radio"
            aria-checked={option.code === language}
            onClick={() => onLanguage(option.code)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              option.code === language ? "bg-ink text-paper" : "border border-ink/15 hover:bg-sand/60"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          onClick={onSample}
          className="flex items-center justify-center gap-2.5 rounded-full border border-ink/15 bg-white/60 py-4 text-sm font-bold uppercase tracking-[0.1em] transition hover:bg-sand/60"
        >
          <PlayIcon /> Hear a sample
        </button>
        <button
          onClick={onLive}
          className="flex items-center justify-center gap-2.5 rounded-full bg-leaf py-4 text-sm font-bold uppercase tracking-[0.1em] text-white shadow-[0_14px_30px_-14px_rgb(23_131_74/0.8)] transition hover:bg-leaf-bright"
        >
          <PhoneIcon /> Call Asha live
        </button>
      </div>

      {notice ? (
        <p role="status" className="rounded-2xl bg-leaf-tint px-4 py-3 text-center text-sm text-leaf">
          {CallConstant.NOTICE[notice]}
        </p>
      ) : (
        <p className="text-center text-xs leading-relaxed text-ink-soft">
          Sample: a scripted call in Asha&apos;s real voice, about 2 minutes. Turn your sound on.
          <br />
          Live: uses your microphone, up to 5 minutes. Transcripts are never saved.
        </p>
      )}
    </div>
  );
}
