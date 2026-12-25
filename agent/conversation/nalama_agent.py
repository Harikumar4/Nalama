from typing import Any

from livekit.agents import Agent, llm
from livekit.agents.beta.tools import EndCallTool

from config import Settings
from conversation.constants import ConversationLine
from conversation.instruction import InstructionBuilder


class NalamaAgent(Agent):
    """
    Description:
        Asha: the LiveKit agent that holds her instructions, her chat history and her tools.
    """

    def __init__(self, settings: Settings, tools: list[Any] | None = None) -> None:
        """
        Description:
            Sets up Asha for one call.
            The chat history starts with a short user turn (see ConversationLine.FIRST_USER_TURN),
            which avoids LiveKit's slower dummy "(empty)" message.
            EndCallTool lets Asha hang up once the patient says goodbye: she says goodbye, then
            the call ends. It is hidden during the opening so she can't hang up while greeting.

        Args:
            settings: the settings for this call.
            tools: the tools to give her in place of the end call tool, for a hospital call.
        """
        history = llm.ChatContext()
        history.add_message(role="user", content=ConversationLine.FIRST_USER_TURN)
        super().__init__(
            instructions=InstructionBuilder.build(settings),
            chat_ctx=history,
            tools=tools or [EndCallTool(ignore_on_enter=True)],
        )
