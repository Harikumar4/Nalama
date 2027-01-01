import asyncio
import logging
from collections.abc import Callable
from dataclasses import replace

from livekit.agents import RunContext, StopResponse, function_tool, llm
from livekit.agents.beta.tools.end_call import END_CALL_DESCRIPTION
from livekit.agents.llm import ToolFlag
from livekit.agents.voice.speech_handle import SpeechHandle

from config import Settings
from conversation import HospitalInstruction, InstructionBuilder, NalamaAgent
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
        self.call_settings = settings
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
            Ends the call after one goodbye, like LiveKit's end call tool, once the checks still
            running have had END_HOLD_S to finish. When Asha spoke in the same reply as the tool
            call, those words were her goodbye: they are played to the end and nothing more is
            asked of the model, so she never says goodbye a second time.

        Args:
            ctx: LiveKit's context for this tool call.

        Returns:
            What the model is told to do next, when it has not said goodbye yet.

        Raises:
            StopResponse: a red problem was found, or the goodbye has already been said.
        """
        await self.flag.hold()
        if self.flag.red:
            raise StopResponse()
        await ctx.wait_for_playout()
        ctx.speech_handle.add_done_callback(self.on_goodbye_done)
        if self.said_goodbye():
            raise StopResponse()
        return HospitalInstruction.END_CALL

    def said_goodbye(self) -> bool:
        """
        Description:
            Tells whether Asha's own words are the newest thing in the call, which means she
            spoke in the reply that carried the end call tool.

        Returns:
            True when the last message of the call is hers.
        """
        messages = [item for item in self.chat_ctx.items if item.type == "message"]
        return bool(messages) and messages[-1].role == "assistant"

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
            Waits WRAP_UP_S, then tells Asha to finish what is left and say goodbye.
        """
        await asyncio.sleep(HospitalCallLimit.WRAP_UP_S)
        logger.info("[HospitalAgent.wrap_up] telling Asha to finish")
        await self.update_instructions(self.wrap_up_text())

    def wrap_up_text(self) -> str:
        """
        Description:
            Writes Asha's instructions for the end of a call. On a call with its own list, the
            questions that came from documents are taken out of the list, because she would
            otherwise still ask them. On any other call the four safety questions stay.

        Returns:
            The whole text of her instructions.
        """
        if not self.call_settings.questions:
            return self.instructions + HospitalInstruction.WRAP_UP
        kept = tuple(
            (text, source)
            for text, source in self.call_settings.questions
            if source != HospitalInstruction.DOCUMENT
        )
        shorter = InstructionBuilder.build(replace(self.call_settings, questions=kept))
        return shorter + (
            HospitalInstruction.PLANNED_WRAP_UP if kept else HospitalInstruction.WRAP_UP
        )
