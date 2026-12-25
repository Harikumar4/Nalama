import asyncio
import logging
from collections.abc import Awaitable, Callable

from livekit.agents import AgentSession, JobContext

from call.constants import CallEvent, CallLimit, WebEvent
from call.util import CallLimitUtil, CallLogLockError, WebCallUtil
from conversation import ConversationLine

logger = logging.getLogger(__name__)


class DailyLimit:
    """
    Description:
        Caps how many web calls Asha takes per day while she runs on a laptop. Each call adds
        a line to a small gitignored log, and today's lines are counted, all under a lock on
        the file so calls that start in the same instant queue rather than race. If the lock
        can't be taken the call is refused, so a stuck log can't let calls through uncounted.
    """

    @classmethod
    def claim(cls, limit: int) -> bool:
        """
        Description:
            Takes one of today's calls if any are left.

        Args:
            limit: today's allowance, from DAILY_CALL_LIMIT.

        Returns:
            True when the call may go ahead.
        """
        try:
            allowed, count = CallLimitUtil.claim_slot(CallLimitUtil.log_path(), limit)
        except CallLogLockError:
            logger.exception("[DailyLimit.claim] refused, log locked | limit=%s", limit)
            return False
        if not allowed:
            logger.info("[DailyLimit.claim] refused | today=%s limit=%s", count, limit)
            return False
        logger.info("[DailyLimit.claim] call allowed | today=%s limit=%s", count, limit)
        return True

    @staticmethod
    async def refuse(session: AgentSession, ctx: JobContext, language: str) -> None:
        """
        Description:
            Tells the page the limit is reached, says the refusal line, then ends the call.

        Args:
            session: the call's LiveKit session.
            ctx: the LiveKit job for this call.
            language: the call language, which picks the fixed line.
        """
        await WebCallUtil.publish(ctx.room, WebEvent.LIMIT_REACHED)
        await session.say(ConversationLine.LIMIT_REACHED[language], allow_interruptions=False)
        await ctx.delete_room()
        ctx.shutdown(reason=CallEvent.LIMIT_REASON)


class CallCap:
    """
    Description:
        The hard 5-minute cap on a web call. Shortly before the cap Asha stops whatever she is
        saying, says a fixed goodbye, tells the page, and hangs up.
    """

    def __init__(
        self,
        session: AgentSession,
        ctx: JobContext,
        language: str,
        max_s: int = CallLimit.MAX_CALL_S,
        on_end: Callable[[], None] | None = None,
        before_end: Callable[[], Awaitable[None]] | None = None,
    ) -> None:
        """
        Description:
            Prepares the cap for one call. Call start once the session is running.

        Args:
            session: the call's LiveKit session.
            ctx: the LiveKit job for this call, used to hang up.
            language: the call language, which picks the goodbye line.
            max_s: how long the call may last, in seconds.
            on_end: called just before hanging up at the cap, if given.
            before_end: awaited after the goodbye and before anything else, if given.
        """
        self.max_s = max_s
        self.before_end = before_end
        self.on_end = on_end
        self.session = session
        self.ctx = ctx
        self.language = language
        self.task: asyncio.Task[None] | None = None

    def start(self) -> None:
        """
        Description:
            Starts the clock.
        """
        self.task = asyncio.create_task(self.run())

    def cancel(self) -> None:
        """
        Description:
            Stops the clock, for a call that ended before the cap.
        """
        if self.task is not None and not self.task.done():
            self.task.cancel()

    async def run(self) -> None:
        """
        Description:
            Waits until GOODBYE_LEAD_S before the cap, then says goodbye and hangs up.
        """
        await asyncio.sleep(self.max_s - CallLimit.GOODBYE_LEAD_S)
        logger.info("[CallCap.run] cap reached | room=%s", self.ctx.room.name)
        await self.session.interrupt(force=True)
        await self.session.say(
            ConversationLine.TIME_UP_GOODBYE[self.language], allow_interruptions=False
        )
        if self.before_end is not None:
            await self.before_end()
        await WebCallUtil.publish(self.ctx.room, WebEvent.TIME_UP)
        if self.on_end is not None:
            self.on_end()
        await self.ctx.delete_room()
        self.ctx.shutdown(reason=CallEvent.TIME_UP_REASON)
