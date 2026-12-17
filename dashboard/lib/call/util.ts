import { CallConstant } from "@/lib/call/constant";
import type { AshaState, Language, Latency, Line, LiveEvent, Note, Phase } from "@/lib/call/type";

/**
 * Description:
 *   Small helpers for the call panel.
 */
export class CallUtil {
  /**
   * Description:
   *   Formats seconds as a call clock.
   * Args:
   *   seconds: whole seconds since the call started.
   * Returns:
   *   The time as mm:ss.
   */
  static clock(seconds: number): string {
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  }

  /**
   * Description:
   *   The status line under Asha's name.
   * Args:
   *   phase: where the call is.
   *   state: what Asha is doing during a live call.
   * Returns:
   *   The text to show.
   */
  static statusLine(phase: Phase, state: AshaState): string {
    if (phase === "idle") return CallConstant.IDLE_STATUS;
    if (phase === "live") return CallConstant.STATE_STATUS[state];
    return CallConstant.PHASE_STATUS[phase];
  }

  /**
   * Description:
   *   The audio file for one sample line.
   * Args:
   *   line: the line to play.
   *   language: which sample it belongs to.
   * Returns:
   *   The clip's URL.
   */
  static clipUrl(line: Line, language: Language): string {
    return `${CallConstant.CLIP_DIR[language]}/${line.id}.mp3`;
  }

  /**
   * Description:
   *   How long Asha pauses before a reply: the time to hear the end of the patient's turn,
   *   think, and start speaking.
   * Args:
   *   line: one of Asha's lines.
   * Returns:
   *   The pause in milliseconds, 0 when the line has no latency.
   */
  static thinkingMs(line: Line): number {
    if (!line.latency) return 0;
    const { heard, thought, spoke } = line.latency;
    return (heard + thought + spoke) * 1000;
  }

  /**
   * Description:
   *   How long a line stays on screen when its audio can't play.
   * Args:
   *   line: the line being shown.
   * Returns:
   *   The time in milliseconds.
   */
  static fallbackMs(line: Line): number {
    return CallConstant.FALLBACK_BASE_MS + line.text.length * CallConstant.FALLBACK_PER_CHAR_MS;
  }

  /**
   * Description:
   *   The notes Asha took so far, in call order.
   * Args:
   *   lines: the lines shown so far.
   * Returns:
   *   The notes.
   */
  static notesOf(lines: Line[]): Note[] {
    return lines.flatMap((line) => (line.note ? [line.note] : []));
  }

  /**
   * Description:
   *   Unlocks an audio element for later playback. Phones only allow audio that starts inside
   *   a tap, so this plays a muted clip during the tap.
   * Args:
   *   audio: the element the sample plays through.
   *   language: which sample is about to play.
   */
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

  /**
   * Description:
   *   Adds a line, or replaces the one with the same id when it already exists.
   * Args:
   *   lines: the lines shown so far.
   *   line: the new or updated line.
   * Returns:
   *   The new list.
   */
  static upsert(lines: Line[], line: Line): Line[] {
    const at = lines.findIndex((shown) => shown.id === line.id);
    if (at < 0) return [...lines, line];
    return lines.map((shown, i) => (i === at ? line : shown));
  }

  /**
   * Description:
   *   Reads one of Asha's data messages.
   * Args:
   *   payload: the bytes LiveKit delivered.
   * Returns:
   *   The event, or null when the bytes aren't one of hers.
   */
  static parseEvent(payload: Uint8Array): LiveEvent | null {
    try {
      const data = JSON.parse(new TextDecoder().decode(payload)) as LiveEvent;
      return typeof data.type === "string" ? data : null;
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  }

  /**
   * Description:
   *   Asha's state from the LiveKit attribute she sets. States the panel doesn't show, like
   *   initializing, count as listening.
   * Args:
   *   value: the attribute's value.
   * Returns:
   *   The state to show.
   */
  static ashaState(value: string | undefined): AshaState {
    if (value === "thinking" || value === "speaking") return value;
    return "listening";
  }

  /**
   * Description:
   *   The latency from a latency event.
   * Args:
   *   event: the event.
   * Returns:
   *   The three timings.
   */
  static latencyOf(event: Extract<LiveEvent, { type: "latency" }>): Latency {
    return { heard: event.heard, thought: event.thought, spoke: event.spoke };
  }
}
