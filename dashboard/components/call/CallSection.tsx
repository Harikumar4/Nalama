import { CallIntro } from "@/components/call/CallIntro";
import { CallPanel } from "@/components/call/CallPanel";

/**
 * Description:
 *   The "Try it" section: how to try Asha on the left, the call panel on the right.
 *   "Hear a sample" plays a scripted call in Asha's real voice. "Call Asha live" talks to her
 *   through the mic over LiveKit.
 * Returns:
 *   The section element.
 */
export function CallSection() {
  return (
    <section id="try" className="mx-auto max-w-6xl px-3 md:px-8">
      <div className="relative overflow-hidden rounded-[36px] bg-sand px-5 py-12 md:px-12 md:py-16">
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-paper/60 blur-3xl" />
        <div className="relative grid gap-10 md:grid-cols-12 md:gap-12">
          <CallIntro />
          <div id="call" className="scroll-mt-6 md:col-span-7">
            <CallPanel />
          </div>
        </div>
      </div>
    </section>
  );
}
