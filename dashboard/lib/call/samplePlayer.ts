import { CallConstant } from "@/lib/call/constant";
import type { Language, Line, SamplePlayerEvents } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

export class SamplePlayer {
  audio: HTMLAudioElement | null = null;
  timers: number[] = [];
  run = 0;
  language: Language = CallConstant.DEFAULT_LANGUAGE;

  constructor(readonly events: SamplePlayerEvents) {}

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

  cancel(): void {
    this.run++;
    this.audio?.pause();
    this.timers.forEach((timer) => window.clearTimeout(timer));
    this.timers = [];
  }

  later(callback: () => void, ms: number): void {
    this.timers.push(window.setTimeout(callback, ms));
  }

  wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.later(resolve, ms));
  }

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
