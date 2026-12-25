import asyncio
import json
import logging
from typing import Any

import anthropic

from hospital_call.constants import CallMetadata, LiveCheck
from hospital_call.error import LiveCheckError

logger = logging.getLogger(__name__)


class LevelChecker:
    """
    Description:
        Reads one line the patient said, with the lines before it, and lists the health problems
        in it, each green, yellow or red. It asks Claude for an answer in a fixed shape and
        trusts nothing else: any other ending or shape is a failed check.
    """

    def __init__(self, client: anthropic.AsyncAnthropic) -> None:
        """
        Description:
            Prepares the checker.

        Args:
            client: the Claude client to ask.
        """
        self.client = client

    @staticmethod
    def from_env() -> "LevelChecker":
        """
        Description:
            Builds the checker with the key the call's own model uses, ANTHROPIC_API_KEY. The
            client does not retry by itself, because the checker counts its own tries.

        Returns:
            A checker ready to ask Claude.
        """
        return LevelChecker(anthropic.AsyncAnthropic(max_retries=0, timeout=LiveCheck.ATTEMPT_S))

    @staticmethod
    def user_text(lines: list[tuple[str, str]]) -> str:
        """
        Description:
            Writes what the check is given: the earlier lines, then the new patient line.

        Args:
            lines: speaker and text of the recent lines, oldest first, ending with the new
                patient line.

        Returns:
            The text of the request.
        """
        earlier = [f"{LiveCheck.SPEAKERS[speaker]}: {text}" for speaker, text in lines[:-1]]
        return "\n".join(
            [
                LiveCheck.EARLIER,
                *(earlier or [LiveCheck.NO_EARLIER]),
                "",
                LiveCheck.NEW_LINE,
                lines[-1][1],
            ]
        )

    @staticmethod
    def parse(text: str) -> list[dict[str, str | None]]:
        """
        Description:
            Reads the model's answer and keeps only what the database accepts.

        Args:
            text: the answer as JSON text.

        Returns:
            The problems, each with symptom, level, reason and quote_english.

        Raises:
            LiveCheckError: the answer is not JSON or not in the agreed shape.
        """
        try:
            answer = json.loads(text)
        except ValueError:
            raise LiveCheckError("The check's answer is not JSON.") from None
        found = answer.get("problems") if isinstance(answer, dict) else None
        if not isinstance(found, list):
            raise LiveCheckError("The check's answer has no list of problems.")
        problems: list[dict[str, str | None]] = []
        for entry in found:
            problem: dict[str, Any] = entry if isinstance(entry, dict) else {}
            symptom, reason = problem.get("symptom"), problem.get("reason")
            level, quote = problem.get("level"), problem.get("quote_english")
            if (
                not isinstance(symptom, str)
                or not symptom.strip()
                or not isinstance(reason, str)
                or level not in LiveCheck.LEVELS
                or not (quote is None or isinstance(quote, str))
            ):
                raise LiveCheckError("The check's answer has a problem in the wrong shape.")
            problems.append(
                {
                    "symptom": symptom.strip(),
                    "level": level,
                    "reason": reason.strip(),
                    "quote_english": quote,
                }
            )
        return problems

    async def problems(self, lines: list[tuple[str, str]]) -> list[dict[str, str | None]]:
        """
        Description:
            Asks Claude once for the problems in the newest patient line. Thinking is off and
            effort is low, so the answer is quick enough to stop Asha's reply.

        Args:
            lines: speaker (asha or patient) and text of the recent lines, oldest first, ending
                with the new patient line.

        Returns:
            The problems in the new line, possibly none.

        Raises:
            LiveCheckError: Claude could not be reached, refused, ran out of room, or gave an
                answer that is not in the agreed shape.
        """
        if not lines or lines[-1][0] != CallMetadata.SPEAKER_PATIENT:
            raise LiveCheckError("The last line is not the patient's.")
        try:
            message = await self.client.messages.create(
                model=LiveCheck.MODEL,
                max_tokens=LiveCheck.MAX_TOKENS,
                system=LiveCheck.SYSTEM,
                messages=[{"role": "user", "content": LevelChecker.user_text(lines)}],
                thinking={"type": LiveCheck.THINKING},
                output_config={
                    "effort": LiveCheck.EFFORT,
                    "format": {"type": "json_schema", "schema": LiveCheck.SCHEMA},
                },
            )
        except anthropic.APIError:
            logger.exception("[LevelChecker.problems] request failed")
            raise LiveCheckError("The check could not reach Claude.") from None
        if message.stop_reason != LiveCheck.DONE:
            raise LiveCheckError(f"The check stopped with {message.stop_reason}.")
        text = "".join(block.text for block in message.content if block.type == "text")
        return LevelChecker.parse(text)

    async def check(self, lines: list[tuple[str, str]]) -> list[dict[str, str | None]] | None:
        """
        Description:
            Checks one line, trying ATTEMPTS times, each within ATTEMPT_S. A check that still
            fails is logged and skipped, because the review after the call reads every line.

        Args:
            lines: speaker and text of the recent lines, ending with the new patient line.

        Returns:
            The problems in the new line, or None when the check could not be made.
        """
        for attempt in range(1, LiveCheck.ATTEMPTS + 1):
            try:
                return await asyncio.wait_for(self.problems(lines), LiveCheck.ATTEMPT_S)
            except (LiveCheckError, TimeoutError):
                logger.warning("[LevelChecker.check] failed | attempt=%s", attempt, exc_info=True)
        logger.error("[LevelChecker.check] gave up, line left to the review")
        return None

    async def close(self) -> None:
        """
        Description:
            Closes the connection to Claude.
        """
        await self.client.close()
