import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass

from livekit.agents import ConversationItemAddedEvent
from livekit.agents.llm import MetricsReport

from hospital_call.constants import CallMetadata, HospitalCallLimit
from hospital_call.error import CallStoreError
from hospital_call.store import CallStore
from hospital_call.timing import TimingUtil
from hospital_call.util import HospitalCallUtil

logger = logging.getLogger(__name__)


@dataclass
class SavedLine:
    """
    Description:
        One line waiting to be saved.

    Args:
        position: its place in the call.
        speaker: asha or patient.
        text: what was said.
        said_at: when, as an ISO time.
        timing: the reply's timings, for one of Asha's replies.
    """

    position: int
    speaker: str
    text: str
    said_at: str
    timing: dict[str, int] | None = None


class LineRecorder:
    """
    Description:
        Saves each line of the call as it is said, without ever slowing a reply: lines go into a
        queue and one background task saves them in order. A failed save is retried with a growing
        wait, and a retry never duplicates a line because the database ignores a position it has.
        An interrupted reply of Asha's arrives with only the words that were heard.
    """

    def __init__(self, call_id: str, store: CallStore, first_position: int = 1) -> None:
        """
        Description:
            Prepares the recorder for one call.

        Args:
            call_id: the call's id.
            store: the database.
            first_position: the position of the first line to save.
        """
        self.call_id = call_id
        self.store = store
        self.position = first_position
        self.queue: asyncio.Queue[SavedLine] = asyncio.Queue()
        self.patient_metrics: MetricsReport | None = None
        self.worker: asyncio.Task[None] | None = None
        self.listener: Callable[[SavedLine], None] | None = None
        self.settled = first_position - 1
        self.waiting: dict[int, asyncio.Event] = {}

    def start(self) -> None:
        """
        Description:
            Starts the background task that saves lines.
        """
        self.worker = asyncio.create_task(self.run())

    def on_item(self, event: ConversationItemAddedEvent) -> None:
        """
        Description:
            Queues a line when the patient or Asha has said something. An empty line is skipped.
            A reply of Asha's gets the timings that belong to it, worked out from the metrics on
            its own message and on the patient's message before it.

        Args:
            event: LiveKit's event for a new item in the conversation.
        """
        item = event.item
        role = getattr(item, "role", None)
        text = (getattr(item, "text_content", None) or "").strip()
        metrics: MetricsReport = getattr(item, "metrics", None) or MetricsReport()
        if role == CallMetadata.ROLE_PATIENT:
            self.patient_metrics = metrics
        if not text:
            return
        if role == CallMetadata.ROLE_ASHA:
            timing = TimingUtil.reply(self.patient_metrics, metrics)
            self.patient_metrics = None
            self.add(CallMetadata.SPEAKER_ASHA, text, timing)
        elif role == CallMetadata.ROLE_PATIENT:
            self.add(CallMetadata.SPEAKER_PATIENT, text)

    def add(self, speaker: str, text: str, timing: dict[str, int] | None = None) -> None:
        """
        Description:
            Queues one line with the next position, and tells the listener, if there is one.

        Args:
            speaker: asha or patient.
            text: what was said.
            timing: the reply's timings, for one of Asha's replies.
        """
        line = SavedLine(self.position, speaker, text, HospitalCallUtil.now(), timing)
        self.queue.put_nowait(line)
        self.position += 1
        if self.listener is not None:
            self.listener(line)

    def settle(self, position: int) -> None:
        """
        Description:
            Notes that every line up to a position has been saved or given up, and wakes
            whoever waits for one of them.

        Args:
            position: the last line dealt with.
        """
        self.settled = max(self.settled, position)
        for waited in [waited for waited in self.waiting if waited <= self.settled]:
            self.waiting.pop(waited).set()

    async def saved(self, position: int) -> None:
        """
        Description:
            Waits until a line has been saved, or given up, so that what belongs to the line
            can be saved after it.

        Args:
            position: the line's position.
        """
        if position > self.settled:
            await self.waiting.setdefault(position, asyncio.Event()).wait()

    async def run(self) -> None:
        """
        Description:
            Saves queued lines one at a time, for the life of the call.
        """
        while True:
            line = await self.queue.get()
            try:
                await self.save(line)
            finally:
                self.queue.task_done()
                self.settle(line.position)

    async def save(self, line: SavedLine) -> None:
        """
        Description:
            Saves one line, trying SAVE_ATTEMPTS times. A line that never saves is logged and
            skipped, so one bad moment does not hold up the rest.

        Args:
            line: the line to save.
        """
        wait = HospitalCallLimit.SAVE_RETRY_S
        for attempt in range(1, HospitalCallLimit.SAVE_ATTEMPTS + 1):
            try:
                await self.store.save_line(
                    self.call_id, line.position, line.speaker, line.text, line.said_at
                )
                if line.timing is not None:
                    await self.store.save_timing(self.call_id, line.position, line.timing)
                return
            except CallStoreError:
                logger.warning(
                    "[LineRecorder.save] not saved | call=%s position=%s attempt=%s",
                    self.call_id,
                    line.position,
                    attempt,
                )
                if attempt < HospitalCallLimit.SAVE_ATTEMPTS:
                    await asyncio.sleep(wait)
                    wait *= 2
        logger.error(
            "[LineRecorder.save] gave up | call=%s position=%s", self.call_id, line.position
        )

    async def flush(self) -> None:
        """
        Description:
            Waits up to FLUSH_WAIT_S for queued lines to be saved, then stops the task and
            lets go of anything waiting for a line.
        """
        try:
            await asyncio.wait_for(self.queue.join(), HospitalCallLimit.FLUSH_WAIT_S)
        except TimeoutError:
            logger.warning("[LineRecorder.flush] lines left unsaved | call=%s", self.call_id)
        if self.worker is not None:
            self.worker.cancel()
        self.settle(self.position)
