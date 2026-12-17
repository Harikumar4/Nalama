import {
  createLocalAudioTrack,
  type LocalAudioTrack,
  type Participant,
  type RemoteTrack,
  Room,
  RoomEvent,
  type TextStreamReader,
  Track,
} from "livekit-client";
import { CallConstant } from "@/lib/call/constant";
import { ConnectionFailedError, MicDeniedError, TooManyCallsError } from "@/lib/call/error";
import type { Language, Latency, Line, LiveCallEvents, LiveEvent, TokenReply } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

/**
 * Description:
 *   One live call with Asha over LiveKit: asks for the mic, fetches a token, joins the room,
 *   plays Asha's audio, and turns LiveKit's streams into panel events. Knows nothing about
 *   React: it reports through LiveCallEvents.
 *   Transcripts arrive as text streams, one per segment, growing as Asha speaks. The visitor's
 *   own words arrive the same way from the agent. Asha's state is a participant attribute.
 *   A reply's latency arrives after its first audio, so it attaches to Asha's latest line, or
 *   waits for her next one if hers hasn't shown yet.
 *   Each start gets a run number and end bumps it, so a start that is still waiting on the
 *   mic, the token or the room when the visitor hangs up tears down what it made and stops,
 *   instead of bringing the call back. Hanging up mid-connect makes LiveKit reject the
 *   connect, so a cancelled run swallows that error rather than reporting a failure.
 */
export class LiveCall {
  room: Room | null = null;
  mic: LocalAudioTrack | null = null;
  audio: HTMLMediaElement[] = [];
  lines: Line[] = [];
  pendingLatency: Latency | null = null;
  run = 0;

  /**
   * Description:
   *   Creates a call.
   * Args:
   *   events: callbacks for connection, Asha's state, each line, notices and the end.
   */
  constructor(readonly events: LiveCallEvents) {}

  /**
   * Description:
   *   Starts the call: mic first, then token, then the room. Must be called inside the click,
   *   so the browser allows audio. Anything that fails after the mic opened releases it again,
   *   so the browser's mic indicator doesn't stay on.
   * Args:
   *   language: the language Asha should speak.
   * Throws:
   *   MicDeniedError: the browser refused the microphone.
   *   TooManyCallsError: the token route is rate-limiting.
   *   ConnectionFailedError: the token route, the network or the room refused the call.
   */
  async start(language: Language): Promise<void> {
    const run = ++this.run;
    this.lines = [];
    this.pendingLatency = null;
    const mic = await this.openMic();
    if (this.cancelled(run)) return mic.stop();
    this.mic = mic;
    try {
      const grant = await this.fetchToken(language);
      if (this.cancelled(run)) return;
      const room = new Room();
      this.room = room;
      this.listen(room);
      await room.connect(grant.url, grant.token);
      if (this.cancelled(run)) return void (await room.disconnect());
      await room.localParticipant.publishTrack(mic);
      if (this.cancelled(run)) return void (await room.disconnect());
    } catch (error) {
      if (this.cancelled(run)) return;
      await this.end();
      if (error instanceof ConnectionFailedError || error instanceof TooManyCallsError) throw error;
      throw new ConnectionFailedError(error instanceof Error ? error.message : String(error));
    }
    this.events.onConnected();
  }

  /**
   * Description:
   *   Tells whether end was called since a start began.
   * Args:
   *   run: the run number that start took.
   * Returns:
   *   True when the call was hung up in the meantime.
   */
  cancelled(run: number): boolean {
    return this.run !== run;
  }

  /**
   * Description:
   *   Leaves the room and releases the mic and speakers. Safe to call twice.
   */
  async end(): Promise<void> {
    this.run++;
    const room = this.room;
    this.room = null;
    this.mic?.stop();
    this.mic = null;
    this.audio.forEach((element) => element.remove());
    this.audio = [];
    await room?.disconnect();
  }

  /**
   * Description:
   *   Opens the visitor's microphone.
   * Returns:
   *   The local audio track.
   * Throws:
   *   MicDeniedError: the browser refused, or has no microphone.
   */
  async openMic(): Promise<LocalAudioTrack> {
    try {
      return await createLocalAudioTrack();
    } catch (error) {
      if (error instanceof DOMException) throw new MicDeniedError();
      throw error;
    }
  }

  /**
   * Description:
   *   Asks the server for a token to a fresh room with Asha dispatched into it.
   * Args:
   *   language: the language Asha should speak.
   * Returns:
   *   The url, token and room name.
   * Throws:
   *   TooManyCallsError: the route is rate-limiting this visitor or the page.
   *   ConnectionFailedError: the route refused, the network was down, or the reply wasn't JSON.
   */
  async fetchToken(language: Language): Promise<TokenReply> {
    let response: Response;
    let body: TokenReply | { success: false; msg: string };
    try {
      response = await fetch(CallConstant.TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language }),
      });
      body = await response.json();
    } catch (error) {
      if (error instanceof TypeError || error instanceof SyntaxError) {
        throw new ConnectionFailedError(error.message);
      }
      throw error;
    }
    if (response.status === CallConstant.TOO_MANY_STATUS) throw new TooManyCallsError();
    if (!response.ok || !body.success) {
      throw new ConnectionFailedError("msg" in body ? body.msg : response.statusText);
    }
    return body;
  }

  /**
   * Description:
   *   Subscribes to everything the panel shows.
   * Args:
   *   room: the room about to be joined.
   */
  listen(room: Room): void {
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) this.audio.push(track.attach());
    });
    room.on(RoomEvent.ParticipantAttributesChanged, (changed, participant: Participant) => {
      if (participant.isAgent && CallConstant.AGENT_STATE_ATTRIBUTE in changed) {
        this.events.onState(CallUtil.ashaState(changed[CallConstant.AGENT_STATE_ATTRIBUTE]));
      }
    });
    room.on(RoomEvent.DataReceived, (payload, participant, kind, topic) => {
      if (topic !== CallConstant.EVENT_TOPIC) return;
      const event = CallUtil.parseEvent(payload);
      if (event) this.onEvent(event);
    });
    room.on(RoomEvent.Disconnected, () => this.events.onEnded());
    room.registerTextStreamHandler(CallConstant.TRANSCRIPTION_TOPIC, (reader, info) => {
      const who = info.identity === room.localParticipant.identity ? "patient" : "asha";
      void this.readSegment(reader, who);
    });
  }

  /**
   * Description:
   *   Handles one of Asha's data messages.
   * Args:
   *   event: the message.
   */
  onEvent(event: LiveEvent): void {
    if (event.type === "latency") return this.attachLatency(CallUtil.latencyOf(event));
    this.events.onNotice(event.type === "time_up" ? "timeUp" : "limitReached");
  }

  /**
   * Description:
   *   Puts a reply's latency under Asha's latest line, or keeps it for her next one.
   * Args:
   *   latency: the three timings.
   */
  attachLatency(latency: Latency): void {
    const last = [...this.lines].reverse().find((line) => line.who === "asha");
    if (!last || last.latency) {
      this.pendingLatency = latency;
      return;
    }
    this.show({ ...last, latency });
  }

  /**
   * Description:
   *   Reads one transcript segment as it streams in, updating its line with each chunk.
   * Args:
   *   reader: the segment's text stream.
   *   who: whose words these are.
   */
  async readSegment(reader: TextStreamReader, who: Line["who"]): Promise<void> {
    const id = reader.info.attributes?.[CallConstant.SEGMENT_ATTRIBUTE] ?? reader.info.id;
    let text = "";
    for await (const chunk of reader) {
      text += chunk;
      if (!text.trim()) continue;
      const shown = this.lines.find((line) => line.id === id);
      const latency = shown?.latency ?? (who === "asha" ? this.takePendingLatency() : undefined);
      this.show({ id, who, text, latency });
    }
  }

  /**
   * Description:
   *   Hands over a latency that arrived before Asha's line did.
   * Returns:
   *   The waiting latency, if any.
   */
  takePendingLatency(): Latency | undefined {
    const latency = this.pendingLatency ?? undefined;
    this.pendingLatency = null;
    return latency;
  }

  /**
   * Description:
   *   Records a line and reports it to the page.
   * Args:
   *   line: the new or updated line.
   */
  show(line: Line): void {
    this.lines = CallUtil.upsert(this.lines, line);
    this.events.onLine(line);
  }
}
