import logging
import os
from typing import Any

import aiohttp

from hospital_call.constants import HospitalCallLimit, StoreSetting
from hospital_call.error import CallStoreError

logger = logging.getLogger(__name__)


class CallStore:
    """
    Description:
        The agent's way to the database: a few functions only, called over HTTP with the server
        key. The agent never reads or writes a table directly.
    """

    def __init__(self, url: str, key: str) -> None:
        """
        Description:
            Prepares the store. The connection opens on the first request.

        Args:
            url: the database's web address.
            key: the server key.
        """
        self.url = url.rstrip("/")
        self.key = key
        self.http: aiohttp.ClientSession | None = None

    @staticmethod
    def from_env() -> "CallStore":
        """
        Description:
            Builds the store from SUPABASE_URL and SUPABASE_SECRET_KEY.

        Returns:
            A store ready to call the database.

        Raises:
            CallStoreError: either setting is missing.
        """
        url = os.getenv(StoreSetting.ENV_URL, "").strip()
        key = os.getenv(StoreSetting.ENV_KEY, "").strip()
        if not url or not key:
            raise CallStoreError("The database address or key is not set.")
        return CallStore(url, key)

    async def call(self, function: str, **arguments: Any) -> Any:
        """
        Description:
            Calls one database function and returns its JSON answer.

        Args:
            function: the function's name.
            arguments: the function's arguments by name.

        Returns:
            The decoded answer.

        Raises:
            CallStoreError: the request failed, timed out or was refused.
        """
        if self.http is None:
            self.http = aiohttp.ClientSession()
        headers = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
            "Content-Type": "application/json",
        }
        timeout = aiohttp.ClientTimeout(total=HospitalCallLimit.REQUEST_TIMEOUT_S)
        try:
            async with self.http.post(
                f"{self.url}{StoreSetting.RPC_PATH}{function}",
                json=arguments,
                headers=headers,
                timeout=timeout,
            ) as reply:
                if reply.status >= 400:
                    raise CallStoreError(f"{function} was refused with status {reply.status}.")
                return await reply.json(content_type=None)
        except (TimeoutError, aiohttp.ClientError):
            raise CallStoreError(f"{function} could not be reached.") from None

    async def load(self, call_id: str) -> dict[str, Any] | None:
        """
        Description:
            Loads a call that was answered and marks that Asha joined it.

        Args:
            call_id: the call's id.

        Returns:
            The patient's name, the hospital's name and the language, or None when the call is
            not one that is going on.

        Raises:
            CallStoreError: the database could not be reached.
        """
        reply = await self.call(StoreSetting.LOAD, p_call_id=call_id)
        if not isinstance(reply, dict) or reply.get("found") is not True:
            return None
        return reply

    async def still_going(self, call_id: str) -> bool:
        """
        Description:
            Asks whether the call is still going on.

        Args:
            call_id: the call's id.

        Returns:
            True while the call is going on.

        Raises:
            CallStoreError: the database could not be reached.
        """
        return await self.call(StoreSetting.STATE, p_call_id=call_id) is True

    async def save_line(
        self, call_id: str, position: int, speaker: str, text: str, said_at: str
    ) -> None:
        """
        Description:
            Saves one transcript line. The same position twice changes nothing.

        Args:
            call_id: the call's id.
            position: the line's place in the call, from 1.
            speaker: asha or patient.
            text: what was said.
            said_at: when it was said, as an ISO time.

        Raises:
            CallStoreError: the database could not be reached.
        """
        await self.call(
            StoreSetting.SAVE_LINE,
            p_call_id=call_id,
            p_position=position,
            p_speaker=speaker,
            p_text=text,
            p_said_at=said_at,
        )

    async def save_timing(self, call_id: str, position: int, parts: dict[str, int]) -> None:
        """
        Description:
            Saves how long one reply took, against its line.

        Args:
            call_id: the call's id.
            position: the position of Asha's line.
            parts: milliseconds by name: end_of_speech, stt, llm_first_word, tts_first_sound,
                total.

        Raises:
            CallStoreError: the database could not be reached.
        """
        await self.call(
            StoreSetting.SAVE_TIMING,
            p_call_id=call_id,
            p_position=position,
            p_end_of_speech_ms=parts["end_of_speech"],
            p_stt_ms=parts["stt"],
            p_llm_first_word_ms=parts["llm_first_word"],
            p_tts_first_sound_ms=parts["tts_first_sound"],
            p_total_ms=parts["total"],
        )

    async def save_problems(
        self, call_id: str, position: int, problems: list[dict[str, str | None]]
    ) -> bool:
        """
        Description:
            Saves the problems found in one patient line while the call is going on. The same
            line twice changes nothing.

        Args:
            call_id: the call's id.
            position: the patient line's place in the call.
            problems: each with symptom, level, reason and quote_english.

        Returns:
            True when they were saved, False when the review has already saved its result.

        Raises:
            CallStoreError: the database could not be reached, or the line is not saved yet.
        """
        reply = await self.call(
            StoreSetting.SAVE_PROBLEMS,
            p_call_id=call_id,
            p_position=position,
            p_problems=problems,
        )
        return reply is True

    async def end(self, call_id: str, reason: str) -> None:
        """
        Description:
            Records how the call ended. A call that already ended keeps its first reason.

        Args:
            call_id: the call's id.
            reason: one of the EndReason values.

        Raises:
            CallStoreError: the database could not be reached.
        """
        await self.call(StoreSetting.END, p_call_id=call_id, p_reason=reason)

    async def close(self) -> None:
        """
        Description:
            Closes the connection, if one was opened.
        """
        if self.http is not None:
            await self.http.close()
            self.http = None
