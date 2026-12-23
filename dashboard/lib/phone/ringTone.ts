import { PhoneConstant } from "@/lib/phone/constant";

export class RingTone {
  context: AudioContext | null = null;
  master: GainNode | null = null;
  nodes: OscillatorNode[] = [];
  blink: ReturnType<typeof setInterval> | null = null;
  title = "";

  unlock(): void {
    const Context = window.AudioContext;
    this.context ??= new Context();
    void this.context.resume();
  }

  start(seconds: number): void {
    this.stop();
    const context = this.context;
    if (context) {
      void context.resume();
      const master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
      this.master = master;
      const bursts = Math.ceil((seconds * 1000) / PhoneConstant.RING_PERIOD_MS) + 1;
      for (let burst = 0; burst < bursts; burst++) {
        const at = context.currentTime + (burst * PhoneConstant.RING_PERIOD_MS) / 1000;
        for (const frequency of [440, 480]) {
          const tone = context.createOscillator();
          tone.frequency.value = frequency;
          tone.connect(master);
          tone.start(at);
          tone.stop(at + PhoneConstant.RING_BEEP_MS / 1000);
          this.nodes.push(tone);
        }
      }
    }
    if ("vibrate" in navigator) navigator.vibrate(Array.from({ length: 30 }, () => PhoneConstant.VIBRATE_PATTERN).flat());
    this.title = document.title;
    let shown = false;
    this.blink = setInterval(() => {
      shown = !shown;
      document.title = shown ? "Incoming call from Asha" : this.title;
    }, PhoneConstant.TITLE_BLINK_MS);
  }

  stop(): void {
    for (const tone of this.nodes) {
      try {
        tone.stop();
      } catch (error) {
        if (!(error instanceof DOMException)) throw error;
      }
      tone.disconnect();
    }
    this.nodes = [];
    this.master?.disconnect();
    this.master = null;
    if (this.blink) {
      if ("vibrate" in navigator) navigator.vibrate(0);
      clearInterval(this.blink);
      this.blink = null;
      document.title = this.title;
    }
  }
}
