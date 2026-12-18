import { CallConstant } from "@/lib/call/constant";
import type { AshaState, Language, Latency, Line, LiveEvent, Note, Phase } from "@/lib/call/type";

export class CallUtil {
  static clock(seconds: number): string {
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  }

  static statusLine(phase: Phase, state: AshaState): string {
    if (phase === "idle") return CallConstant.IDLE_STATUS;
    if (phase === "live") return CallConstant.STATE_STATUS[state];
    return CallConstant.PHASE_STATUS[phase];
  }

  static clipUrl(line: Line, language: Language): string {
    return `${CallConstant.CLIP_DIR[language]}/${line.id}.mp3`;
  }

  static thinkingMs(line: Line): number {
    if (!line.latency) return 0;
    const { heard, thought, spoke } = line.latency;
    return (heard + thought + spoke) * 1000;
  }

  static fallbackMs(line: Line): number {
    return CallConstant.FALLBACK_BASE_MS + line.text.length * CallConstant.FALLBACK_PER_CHAR_MS;
  }

  static notesOf(lines: Line[]): Note[] {
    return lines.flatMap((line) => (line.note ? [line.note] : []));
  }

  static unlockAudio(audio: HTMLAudioElement, language: Language): void {
    audio.src = CallUtil.clipUrl(CallConstant.SAMPLE[language][0], language);
    audio.muted = true;
    audio
      .play()
      .then(() => {
        audio.pause();
        audio.muted = false;
      })
      .catch(() => {
        audio.muted = false;
      });
  }

  static upsert(lines: Line[], line: Line): Line[] {
    const at = lines.findIndex((shown) => shown.id === line.id);
    if (at < 0) return [...lines, line];
    return lines.map((shown, i) => (i === at ? line : shown));
  }

  static parseEvent(payload: Uint8Array): LiveEvent | null {
    try {
      const data = JSON.parse(new TextDecoder().decode(payload)) as LiveEvent;
      return typeof data.type === "string" ? data : null;
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  }

  static ashaState(value: string | undefined): AshaState {
    if (value === "thinking" || value === "speaking") return value;
    return "listening";
  }

  static latencyOf(event: Extract<LiveEvent, { type: "latency" }>): Latency {
    return { heard: event.heard, thought: event.thought, spoke: event.spoke };
  }
}
