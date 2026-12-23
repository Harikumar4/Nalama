import asyncio
import logging
from collections.abc import Awaitable, Callable

from livekit import rtc

from call import SilenceWatcher
from hospital_call.constants import HospitalCallLimit

logger = logging.getLogger(__name__)


class DropWatcher:
    """
    Description:
        Handles a patient who leaves the room, for any reason: End call, a reload, a closed tab or a
        lost connection all look alike to LiveKit. It asks the database whether the call is still
        going on. If not, the patient pressed End call and the server heard first, so the call is
        over at once. If it is, or the database can't be reached, the silence check pauses and Asha
        waits DROP_WAIT_S. If the same patient comes back in time, she says she is sorry they got
        cut off and repeats her last question. If not, the call ends as dropped.
    """

    def __init__(
        self,
        room: rtc.Room,
        identity: str,
        silence: SilenceWatcher,
        still_going: Callable[[], Awaitable[bool | None]],
        on_back: Callable[[], Awaitable[None]],
        on_gone: Callable[[bool], Awaitable[None]],
    ) -> None:
        """
        Description:
            Prepares the watcher for one call. Call attach to start listening.

        Args:
            room: the call's room.
            identity: the patient's identity in the room.
            silence: the silence check to pause while the patient is away.
            still_going: awaited to ask the database whether the call is going on; gives None
                when the database can't be reached.
            on_back: awaited when the patient returns in time.
            on_gone: awaited when the call is over, with True when the patient left on purpose
                and False when the wait ran out.
        """
        self.room = room
        self.identity = identity
        self.silence = silence
        self.still_going = still_going
        self.on_back = on_back
        self.on_gone = on_gone
        self.wait_task: asyncio.Task[None] | None = None
        self.tasks: set[asyncio.Task[None]] = set()

    def attach(self) -> None:
        """
        Description:
            Subscribes to people leaving and joining the room. A patient who already left, while
            the call was loading or starting, is handled as leaving now.
        """
        self.room.on("participant_disconnected", self.on_left)
        self.room.on("participant_connected", self.on_joined)
        if self.identity not in self.room.remote_participants:
            self.leave()

    def cancel(self) -> None:
        """
        Description:
            Stops a wait in progress, for a call that ended another way.
        """
        if self.wait_task is not None and not self.wait_task.done():
            self.wait_task.cancel()

    def spawn(self, work: Awaitable[None]) -> None:
        """
        Description:
            Runs work in the background and keeps a reference until it finishes.

        Args:
            work: the coroutine to run.
        """
        task = asyncio.ensure_future(work)
        self.tasks.add(task)
        task.add_done_callback(self.tasks.discard)

    def on_left(self, participant: rtc.RemoteParticipant) -> None:
        """
        Description:
            Reacts to the patient leaving, whatever the reason.

        Args:
            participant: the participant who left.
        """
        if participant.identity == self.identity:
            self.leave()

    def leave(self) -> None:
        """
        Description:
            Pauses the silence check and starts finding out whether the call is over.
        """
        logger.info("[DropWatcher.leave] patient left | room=%s", self.room.name)
        self.silence.pause()
        self.wait_task = asyncio.create_task(self.handle())

    def on_joined(self, participant: rtc.RemoteParticipant) -> None:
        """
        Description:
            Reacts to the patient coming back during the wait.

        Args:
            participant: the participant who joined.
        """
        if participant.identity != self.identity:
            return
        if self.wait_task is None or self.wait_task.done():
            return
        self.wait_task.cancel()
        self.wait_task = None
        self.silence.resume()
        self.spawn(self.on_back())

    async def handle(self) -> None:
        """
        Description:
            Ends the call at once if the database says it is over, else waits DROP_WAIT_S and
            reports the call as dropped.
        """
        if await self.still_going() is False:
            await self.on_gone(True)
            return
        await asyncio.sleep(HospitalCallLimit.DROP_WAIT_S)
        await self.on_gone(False)
