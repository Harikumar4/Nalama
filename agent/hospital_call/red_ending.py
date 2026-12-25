import asyncio
import contextlib
import logging
from collections.abc import Callable

from livekit.agents import AgentSession, JobContext

from hospital_call.constants import HospitalCallLimit, RedLine

logger = logging.getLogger(__name__)


class RedEnding:
    """
    Description:
        The fixed ending of a call in which the patient described a possible emergency. Asha
        stops whatever she is saying, says to call 108 or go to the emergency department, asks
        whether someone is with the patient, listens to one answer, repeats the number and hangs
        up. The first and last lines can't be interrupted. A second red changes nothing.
    """

    def __init__(
        self, session: AgentSession, ctx: JobContext, language: str, on_end: Callable[[], None]
    ) -> None:
        """
        Description:
            Prepares the ending for one call. Call start when a red problem is found.

        Args:
            session: the call's LiveKit session.
            ctx: the LiveKit job for this call, used to hang up.
            language: the call language, which picks the fixed lines.
            on_end: called after the closing line, just before hanging up.
        """
        self.session = session
        self.ctx = ctx
        self.language = language
        self.on_end = on_end
        self.active = False
        self.answered = asyncio.Event()
        self.task: asyncio.Task[None] | None = None

    def start(self) -> None:
        """
        Description:
            Starts the ending, from the top, unless it is already running.
        """
        self.active = True
        if self.task is None or self.task.done():
            self.task = asyncio.create_task(self.run())

    def cancel(self) -> None:
        """
        Description:
            Stops the ending where it is, for a patient who left or a session that closed.
        """
        if self.task is not None and not self.task.done():
            self.task.cancel()

    def on_answer(self) -> None:
        """
        Description:
            Notes that the patient has said something since the ending began.
        """
        self.answered.set()

    async def listen(self) -> None:
        """
        Description:
            Waits RED_ANSWER_S for one answer, and RED_SPEAKING_S more for a patient who is in
            the middle of speaking, so their answer is not cut off and lost.
        """
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(self.answered.wait(), HospitalCallLimit.RED_ANSWER_S)
            return
        if self.session.user_state == "speaking":
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(self.answered.wait(), HospitalCallLimit.RED_SPEAKING_S)

    async def run(self) -> None:
        """
        Description:
            Says the fixed ending and hangs up. A session that has closed in the meantime, because
            the patient left, ends the call its own way and is only logged here.
        """
        try:
            await self.session.interrupt(force=True)
            await self.session.say(RedLine.CALL_NOW[self.language], allow_interruptions=False)
            self.answered.clear()
            await self.session.say(RedLine.SOMEONE[self.language])
            await self.listen()
            await self.session.say(RedLine.CLOSING[self.language], allow_interruptions=False)
        except RuntimeError:
            logger.exception("[RedEnding.run] session closed first | room=%s", self.ctx.room.name)
            return
        self.on_end()
        await self.ctx.delete_room()
        self.ctx.shutdown(reason=RedLine.REASON)
