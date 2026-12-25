import asyncio
from collections.abc import Awaitable, Callable

from livekit.agents import (
    AgentSession,
    JobContext,
    UserInputTranscribedEvent,
    UserStateChangedEvent,
)

from call.constants import CallEvent, CallTiming
from conversation import ConversationLine


class SilenceWatcher:
    """
    Description:
        Handles a silent patient. Asha asks once whether they are still there. If they stay
        silent for another SILENCE_BEFORE_CHECK_S, she says goodbye and hangs up.
        LiveKit marks the patient away only once (the state doesn't change again while they
        stay silent), so the second wait is this class's own timer. Only real words cancel it:
        a cough or background noise makes the voice detector say "speaking" too, which
        restarted the whole check in testing.
    """

    def __init__(
        self,
        session: AgentSession,
        ctx: JobContext,
        language: str,
        on_end: Callable[[], None] | None = None,
        before_end: Callable[[], Awaitable[None]] | None = None,
    ) -> None:
        """
        Description:
            Prepares the watcher for one call. Call attach to start listening.

        Args:
            session: the call's LiveKit session.
            ctx: the LiveKit job for this call, used to hang up.
            language: the call language, which picks the fixed lines.
            on_end: called just before hanging up on a silent patient, if given.
            before_end: awaited after the goodbye and before anything else, if given.
        """
        self.before_end = before_end
        self.on_end = on_end
        self.paused = False
        self.session = session
        self.ctx = ctx
        self.language = language
        self.check_task: asyncio.Task[None] | None = None

    def attach(self) -> None:
        """
        Description:
            Subscribes to the session events the watcher needs.
        """
        self.session.on(CallEvent.USER_STATE, self.on_user_state)
        self.session.on(CallEvent.USER_TRANSCRIBED, self.on_patient_words)

    def on_user_state(self, event: UserStateChangedEvent) -> None:
        """
        Description:
            Starts the silence check when the patient becomes away, unless one is running.

        Args:
            event: LiveKit's user state change.
        """
        if event.new_state == CallEvent.USER_AWAY and not self.paused and not self.is_checking():
            self.check_task = asyncio.create_task(self.check_in())

    def on_patient_words(self, event: UserInputTranscribedEvent) -> None:
        """
        Description:
            Cancels a running silence check once the patient says real words.

        Args:
            event: LiveKit's transcription of the patient's speech.
        """
        task = self.check_task
        if event.is_final and event.transcript.strip() and task is not None and not task.done():
            task.cancel()

    def cancel(self) -> None:
        """
        Description:
            Stops a running silence check, for a call that ended in the middle of one.
        """
        if self.is_checking() and self.check_task is not None:
            self.check_task.cancel()

    def pause(self) -> None:
        """
        Description:
            Stops watching for silence and cancels a check in progress, while the patient's
            connection is down.
        """
        self.paused = True
        self.cancel()

    def resume(self) -> None:
        """
        Description:
            Watches for silence again once the patient is back.
        """
        self.paused = False

    def is_checking(self) -> bool:
        """
        Description:
            Tells whether a silence check is running.

        Returns:
            True while a check is waiting or speaking.
        """
        return self.check_task is not None and not self.check_task.done()

    async def check_in(self) -> None:
        """
        Description:
            Asks if the patient is still there, waits, then says goodbye and hangs up.
            Hanging up works like the end_call tool: deleting the room hangs up a phone caller
            (skipped in console mode), then the job stops.
        """
        await self.session.say(ConversationLine.STILL_THERE[self.language])
        await asyncio.sleep(CallTiming.SILENCE_BEFORE_CHECK_S)
        await self.session.say(ConversationLine.SILENT_GOODBYE[self.language])
        if self.before_end is not None:
            await self.before_end()
        if self.on_end is not None:
            self.on_end()
        await self.ctx.delete_room()
        self.ctx.shutdown(reason=CallEvent.SILENT_REASON)
