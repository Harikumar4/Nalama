import asyncio
import logging
from collections.abc import Callable

from livekit.agents import RunContext, StopResponse, function_tool, llm
from livekit.agents.beta.tools.end_call import END_CALL_DESCRIPTION
from livekit.agents.llm import ToolFlag
from livekit.agents.voice.speech_handle import SpeechHandle

from config import Settings
from conversation import HospitalInstruction, NalamaAgent
from hospital_call.constants import HospitalCallLimit
from hospital_call.flag import LiveFlag

logger = logging.getLogger(__name__)


class HospitalAgent(NalamaAgent):
    """
    Description:
        Asha on a call from the patient's own page. She is the same agent with two differences.
        Her end call tool has the same name and description as LiveKit's, but waits for a check
        of the patient's last words before the goodbye, and leaves the hang-up to the fixed
        ending when that check finds a red problem. And once a red problem is found the language
        model never replies again: what the patient says next is kept for the transcript only.
    """

    def __init__(
        self, settings: Settings, flag: LiveFlag, on_answer: Callable[[str], None]
    ) -> None:
        """
        Description:
            Sets up Asha for one hospital call.

        Args:
            settings: the settings for this call.
            flag: the call's live flag.
            on_answer: called with what the patient says after a red problem was found.
        """
        self.flag = flag
        self.on_answer = on_answer
        self.wrap_up_task: asyncio.Task[None] | None = None
        super().__init__(
            settings,
            tools=[
                function_tool(
                    self.end_call,
                    name="end_call",
                    description=f"{END_CALL_DESCRIPTION}\n",
                    flags=ToolFlag.IGNORE_ON_ENTER,
                )
            ],
        )

    async def end_call(self, ctx: RunContext) -> str:
        """
        Description:
            Ends the call after a goodbye, like LiveKit's end call tool, once the checks still
            running have had END_HOLD_S to finish.

        Args:
            ctx: LiveKit's context for this tool call.

        Returns:
            What the model is told to do next.

        Raises:
            StopResponse: a red problem was found, so there is no goodbye from the model.
        """
        await self.flag.hold()
        if self.flag.red:
            raise StopResponse()
        ctx.speech_handle.add_done_callback(self.on_goodbye_done)
        return HospitalInstruction.END_CALL

    def on_goodbye_done(self, handle: SpeechHandle) -> None:
        """
        Description:
            Closes the session once the goodbye has been said, unless a red problem was found
            in the meantime and the fixed ending now owns the hang-up.

        Args:
            handle: the speech that carried the tool call and the goodbye.
        """
        if not self.flag.red:
            self.session.shutdown()

    async def on_user_turn_completed(
        self, turn_ctx: llm.ChatContext, new_message: llm.ChatMessage
    ) -> None:
        """
        Description:
            Lets the model reply as usual, until a red problem is found. From then on the
            patient's words are handed over for the transcript and no reply is made. LiveKit
            drops a turn that is stopped here, so it would otherwise never be saved.

        Args:
            turn_ctx: the chat history for this reply.
            new_message: what the patient has just said.

        Raises:
            StopResponse: a red problem was found earlier in the call.
        """
        if not self.flag.red:
            return
        text = (new_message.text_content or "").strip()
        if text:
            self.on_answer(text)
        raise StopResponse()

    def start_wrap_up(self) -> None:
        """
        Description:
            Starts the clock that tells Asha, WRAP_UP_S into the call, to finish up.
        """
        self.wrap_up_task = asyncio.create_task(self.wrap_up())

    def cancel(self) -> None:
        """
        Description:
            Stops the wrap-up clock, for a call that ended first.
        """
        if self.wrap_up_task is not None and not self.wrap_up_task.done():
            self.wrap_up_task.cancel()

    async def wrap_up(self) -> None:
        """
        Description:
            Waits WRAP_UP_S, then adds to Asha's instructions that she must finish what is left
            of the four safety questions and say goodbye.
        """
        await asyncio.sleep(HospitalCallLimit.WRAP_UP_S)
        logger.info("[HospitalAgent.wrap_up] telling Asha to finish")
        await self.update_instructions(self.instructions + HospitalInstruction.WRAP_UP)
