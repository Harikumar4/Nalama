import asyncio
import logging

from livekit.agents import AgentSession, JobContext

from call.constants import CallEvent, CallLimit, WebEvent
from call.util import CallLimitUtil, WebCallUtil
from conversation import ConversationLine

logger = logging.getLogger(__name__)


class DailyLimit:
    """
    Description:
        Caps how many web calls Asha takes per day while she runs on a laptop. The count lives
        in a small gitignored file and resets with the date.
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

        Raises:
            CallCounterError: the counter file is unreadable.
        """
        path = CallLimitUtil.counter_path()
        count = CallLimitUtil.read_count(path)
        if count >= limit:
            logger.info("[DailyLimit.claim] refused | today=%s limit=%s", count, limit)
            return False
        CallLimitUtil.write_count(path, count + 1)
        logger.info("[DailyLimit.claim] call allowed | today=%s limit=%s", count + 1, limit)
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

    def __init__(self, session: AgentSession, ctx: JobContext, language: str) -> None:
        """
        Description:
            Prepares the cap for one call. Call start once the session is running.

        Args:
            session: the call's LiveKit session.
            ctx: the LiveKit job for this call, used to hang up.
            language: the call language, which picks the goodbye line.
        """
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

    async def run(self) -> None:
        """
        Description:
            Waits until GOODBYE_LEAD_S before the cap, then says goodbye and hangs up.
        """
        await asyncio.sleep(CallLimit.MAX_CALL_S - CallLimit.GOODBYE_LEAD_S)
        logger.info("[CallCap.run] cap reached | room=%s", self.ctx.room.name)
        await self.session.interrupt(force=True)
        await self.session.say(
            ConversationLine.TIME_UP_GOODBYE[self.language], allow_interruptions=False
        )
        await WebCallUtil.publish(self.ctx.room, WebEvent.TIME_UP)
        await self.ctx.delete_room()
        self.ctx.shutdown(reason=CallEvent.TIME_UP_REASON)
