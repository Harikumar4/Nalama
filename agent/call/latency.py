import asyncio

from livekit.agents import (
    AgentSession,
    JobContext,
    MetricsCollectedEvent,
    metrics,
)

from call.constants import CallEvent, WebEvent
from call.util import WebCallUtil


class ReplyLatency:
    """
    Description:
        Sends the page how long each of Asha's replies took, in three parts:
            heard: from the patient's last word to Asha deciding the turn is over, which
                   includes the fixed 1 s silence and waiting for the transcript.
            thought: from the turn ending to Claude's first token.
            spoke: from Claude's first token to Sarvam's first audio.
        LiveKit reports each part as a separate metric, all tagged with the same speech id.
        Once all three are in, one latency event goes to the page.
    """

    def __init__(self, session: AgentSession, ctx: JobContext) -> None:
        """
        Description:
            Prepares the collector for one call. Call attach to start listening.

        Args:
            session: the call's LiveKit session.
            ctx: the LiveKit job for this call, whose room the events go to.
        """
        self.session = session
        self.ctx = ctx
        self.parts: dict[str, dict[str, float]] = {}
        self.sends: set[asyncio.Task[None]] = set()

    def attach(self) -> None:
        """
        Description:
            Subscribes to the session's metrics event, in decorator form for the same reason as
            StageMetric.
        """
        self.session.on(CallEvent.METRICS)(self.on_metrics)

    def on_metrics(self, event: MetricsCollectedEvent) -> None:
        """
        Description:
            Records one part of a reply's latency and sends the event once the reply is whole.
            Only the first TTS segment of a reply counts for spoke.

        Args:
            event: the metrics LiveKit collected for a stage.
        """
        data = event.metrics
        if isinstance(data, metrics.EOUMetrics) and data.speech_id:
            self.record(data.speech_id, "heard", data.end_of_utterance_delay)
        elif isinstance(data, metrics.LLMMetrics) and data.speech_id and data.ttft >= 0:
            self.record(data.speech_id, "thought", data.ttft)
        elif isinstance(data, metrics.TTSMetrics) and data.speech_id:
            if "spoke" not in self.parts.get(data.speech_id, {}):
                self.record(data.speech_id, "spoke", data.ttfb)

    def record(self, speech_id: str, part: str, seconds: float) -> None:
        """
        Description:
            Stores one part and sends the latency event when all three are known. The send runs
            as a task that is held until done, since Python may drop an unreferenced task.

        Args:
            speech_id: LiveKit's id for the reply.
            part: heard, thought or spoke.
            seconds: how long that part took.
        """
        parts = self.parts.setdefault(speech_id, {})
        parts[part] = round(seconds, 2)
        if len(parts) == 3:
            del self.parts[speech_id]
            task = asyncio.create_task(
                WebCallUtil.publish(self.ctx.room, WebEvent.LATENCY, **parts)
            )
            self.sends.add(task)
            task.add_done_callback(self.sends.discard)
