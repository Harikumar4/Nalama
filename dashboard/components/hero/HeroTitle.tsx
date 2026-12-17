import { WavyWord } from "@/components/hero/WavyWord";

/**
 * Description:
 *   The hero headline with the Tamil chip above it. "calls" has a moving green wavy
 *   underline, the hint that this is about voice.
 * Returns:
 *   The chip and the h1.
 */
export function HeroTitle() {
  return (
    <>
      <p
        className="rise mx-auto mb-7 inline-flex items-center gap-2 rounded-full bg-paper/80 px-4 py-1.5 text-sm text-ink-soft shadow-sm lg:mx-0"
        style={{ animationDelay: "0.05s" }}
      >
        <span lang="ta" className="font-semibold text-ink">
          நலமா?
        </span>
        <span className="text-ink/30">·</span>
        Are you well?
      </p>

      <h1 className="font-display text-[12.5vw] font-extrabold leading-[0.92] tracking-[-0.045em] md:text-[6.6rem] lg:text-[5rem] xl:text-[5.5rem]">
        <span className="rise inline-block" style={{ animationDelay: "0.15s" }}>
          Asha <WavyWord>calls</WavyWord>
        </span>
        <br />
        <span className="rise inline-block" style={{ animationDelay: "0.3s" }}>
          after surgery.
        </span>
      </h1>
    </>
  );
}
