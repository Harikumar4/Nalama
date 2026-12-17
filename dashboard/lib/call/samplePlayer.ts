import { CallConstant } from "@/lib/call/constant";
import type { Language, Line, SamplePlayerEvents } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

/**
 * Description:
 *   Plays the sample call: each line shows as its audio plays, with Asha's thinking pause
 *   before her replies. Knows nothing about React: it reports through SamplePlayerEvents.
 *   Each start gets a run number. Cancelling bumps it, so a playing sample stops at its
 *   next step.
 */
export class SamplePlayer {
  audio: HTMLAudioElement | null = null;
  timers: number[] = [];
  run = 0;
  language: Language = CallConstant.DEFAULT_LANGUAGE;

  /**
   * Description:
   *   Creates a player.
   * Args:
   *   events: callbacks for connection, Asha's state, each new line and the end.
   */
  constructor(readonly events: SamplePlayerEvents) {}

  /**
   * Description:
   *   Starts a fresh sample call. Must be called inside the click, so phones allow the audio.
   * Args:
   *   language: which sample to play.
   */
  start(language: Language): void {
    this.cancel();
    this.language = language;
    const run = this.run;
    this.audio ??= new Audio();
    CallUtil.unlockAudio(this.audio, language);
    this.later(() => {
      this.events.onConnected();
      void this.play(run);
    }, CallConstant.CONNECT_DELAY_MS);
  }

  /**
   * Description:
   *   Stops the sample at once: audio, timers and the playing loop.
   */
  cancel(): void {
    this.run++;
    this.audio?.pause();
    this.timers.forEach((timer) => window.clearTimeout(timer));
    this.timers = [];
  }

  /**
   * Description:
   *   Runs a callback after a delay, cancelled with the call.
   * Args:
   *   callback: what to run.
   *   ms: the delay in milliseconds.
   */
  later(callback: () => void, ms: number): void {
    this.timers.push(window.setTimeout(callback, ms));
  }

  /**
   * Description:
   *   Waits, cancelled with the call.
   * Args:
   *   ms: the wait in milliseconds.
   * Returns:
   *   A promise that resolves after the wait.
   */
  wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.later(resolve, ms));
  }

  /**
   * Description:
   *   Plays one line's clip to the end. If the browser blocks audio, waits about as long as
   *   the line would take instead.
   * Args:
   *   line: the line to play.
   * Returns:
   *   A promise that resolves when the line is done.
   */
  say(line: Line): Promise<void> {
    return new Promise((resolve) => {
      const audio = this.audio;
      const fallback = () => this.later(resolve, CallUtil.fallbackMs(line));
      if (!audio) return fallback();
      audio.onended = () => resolve();
      audio.onerror = () => fallback();
      audio.src = CallUtil.clipUrl(line, this.language);
      audio.play().catch(fallback);
    });
  }

  /**
   * Description:
   *   Plays every line in order, then reports the end.
   * Args:
   *   run: the run number this playback belongs to.
   */
  async play(run: number): Promise<void> {
    for (const line of CallConstant.SAMPLE[this.language]) {
      if (line.who === "asha" && line.latency) {
        this.events.onState("thinking");
        await this.wait(CallUtil.thinkingMs(line));
      } else if (line.who === "patient") {
        await this.wait(CallConstant.PATIENT_PAUSE_MS);
      }
      if (this.run !== run) return;
      this.events.onState(line.who === "asha" ? "speaking" : "listening");
      this.events.onLine(line);
      await this.say(line);
      if (this.run !== run) return;
      this.events.onState("listening");
    }
    await this.wait(CallConstant.END_PAUSE_MS);
    if (this.run === run) this.events.onFinished();
  }
}
