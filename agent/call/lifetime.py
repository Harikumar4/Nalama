import logging
from typing import Protocol

from livekit.agents import AgentSession, CloseEvent, CloseReason, JobContext

from call.constants import CallEvent

logger = logging.getLogger(__name__)


class Cancellable(Protocol):
    """
    Description:
        Anything with a timer that a closed session should stop.
    """

    def cancel(self) -> None: ...


class CallLifetime:
    """
    Description:
        Ends the job cleanly when the session closes, however it closes. When the visitor hangs
        up, LiveKit closes the session but keeps the room and the job, so the call cap and the
        silence check would keep sleeping and later fail against a closed session. This cancels
        every timer it was given, deletes the room so it can't be rejoined, and stops the job.
    """

    def __init__(self, session: AgentSession, ctx: JobContext) -> None:
        """
        Description:
            Prepares the lifetime for one call. Call attach after registering the timers.

        Args:
            session: the call's LiveKit session.
            ctx: the LiveKit job for this call.
        """
        self.session = session
        self.ctx = ctx
        self.owners: list[Cancellable] = []

    def watch(self, owner: Cancellable) -> None:
        """
        Description:
            Registers something with a cancel method, such as CallCap or SilenceWatcher, to be
            cancelled when the session closes.

        Args:
            owner: an object with a cancel() method.
        """
        self.owners.append(owner)

    def attach(self) -> None:
        """
        Description:
            Subscribes to the session's close event.
        """
        self.session.on(CallEvent.SESSION_CLOSE, self.on_close)

    def on_close(self, event: CloseEvent) -> None:
        """
        Description:
            Cancels the registered timers and, unless the job is already shutting down, hangs up
            and stops the job.

        Args:
            event: LiveKit's close event with the reason.
        """
        logger.info("[CallLifetime.on_close] session closed | reason=%s", event.reason.value)
        for owner in self.owners:
            owner.cancel()
        if event.reason is CloseReason.JOB_SHUTDOWN:
            return
        self.ctx.delete_room()
        self.ctx.shutdown(reason=event.reason.value)
