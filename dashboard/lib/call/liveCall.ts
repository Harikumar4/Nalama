import {
  createLocalAudioTrack,
  DisconnectReason,
  type LocalAudioTrack,
  type Participant,
  type RemoteTrack,
  Room,
  RoomEvent,
  type TextStreamReader,
  Track,
} from "livekit-client";
import { CallConstant } from "@/lib/call/constant";
import { CallUnavailableError, ConnectionFailedError, MicDeniedError, TooManyCallsError } from "@/lib/call/error";
import type { Language, Latency, Line, LiveCallEvents, LiveEvent, TokenReply, TokenSource } from "@/lib/call/type";
import { CallUtil } from "@/lib/call/util";

export class LiveCall {
  room: Room | null = null;
  mic: LocalAudioTrack | null = null;
  audio: HTMLMediaElement[] = [];
  lines: Line[] = [];
  pendingLatency: Latency | null = null;
  run = 0;

  constructor(
    readonly events: LiveCallEvents,
    readonly tokenSource?: TokenSource,
  ) {}

  async start(language: Language): Promise<void> {
    const run = ++this.run;
    this.lines = [];
    this.pendingLatency = null;
    const mic = await this.openMic();
    if (this.cancelled(run)) return mic.stop();
    this.mic = mic;
    try {
      const grant = await (this.tokenSource ?? ((chosen) => this.fetchToken(chosen)))(language);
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
      if (error instanceof ConnectionFailedError || error instanceof TooManyCallsError || error instanceof CallUnavailableError) throw error;
      throw new ConnectionFailedError(error instanceof Error ? error.message : String(error));
    }
    this.events.onConnected();
  }

  cancelled(run: number): boolean {
    return this.run !== run;
  }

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

  silence(): void {
    this.mic?.stop();
  }

  setMuted(muted: boolean): void {
    if (muted) void this.mic?.mute();
    else void this.mic?.unmute();
  }

  async openMic(): Promise<LocalAudioTrack> {
    try {
      return await createLocalAudioTrack();
    } catch (error) {
      if (error instanceof DOMException) throw new MicDeniedError();
      throw error;
    }
  }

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
    room.on(RoomEvent.Disconnected, (reason) => this.events.onEnded(reason === DisconnectReason.ROOM_DELETED));
    room.registerTextStreamHandler(CallConstant.TRANSCRIPTION_TOPIC, (reader, info) => {
      const who = info.identity === room.localParticipant.identity ? "patient" : "asha";
      void this.readSegment(reader, who);
    });
  }

  onEvent(event: LiveEvent): void {
    if (event.type === "latency") return this.attachLatency(CallUtil.latencyOf(event));
    this.events.onNotice(event.type === "time_up" ? "timeUp" : "limitReached");
  }

  attachLatency(latency: Latency): void {
    const last = [...this.lines].reverse().find((line) => line.who === "asha");
    if (!last || last.latency) {
      this.pendingLatency = latency;
      return;
    }
    this.show({ ...last, latency });
  }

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

  takePendingLatency(): Latency | undefined {
    const latency = this.pendingLatency ?? undefined;
    this.pendingLatency = null;
    return latency;
  }

  show(line: Line): void {
    this.lines = CallUtil.upsert(this.lines, line);
    this.events.onLine(line);
  }
}
