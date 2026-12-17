import json
import logging
from dataclasses import replace
from datetime import date
from pathlib import Path

from livekit import rtc

from call.constants import CallLimit, WebEvent
from config import LanguageConstant, Settings

logger = logging.getLogger(__name__)


class CallCounterError(Exception):
    """
    Description:
        The daily call counter file can't be read.
    """


class CallLimitUtil:
    """
    Description:
        Reads and writes the file that counts today's web calls.
    """

    @staticmethod
    def counter_path() -> Path:
        """
        Description:
            Where the counter lives: next to `agent.py`, gitignored.

        Returns:
            The counter file's path.
        """
        return Path(__file__).resolve().parents[1] / CallLimit.COUNTER_FILE

    @staticmethod
    def today() -> str:
        """
        Description:
            Today's date on this laptop's clock, the day the counter resets on.

        Returns:
            The date as YYYY-MM-DD.
        """
        return date.today().isoformat()

    @staticmethod
    def read_count(path: Path) -> int:
        """
        Description:
            How many web calls were taken today. A missing file or a file from another day
            counts as zero.

        Args:
            path: the counter file.

        Returns:
            Today's count.

        Raises:
            CallCounterError: the file exists but isn't valid JSON.
        """
        if not path.exists():
            return 0
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            logger.exception("[CallLimitUtil.read_count] unreadable counter | path=%s", path)
            raise CallCounterError("Call counter is unreadable.") from None
        if data.get(CallLimit.DATE_KEY) != CallLimitUtil.today():
            return 0
        return int(data.get(CallLimit.COUNT_KEY, 0))

    @staticmethod
    def write_count(path: Path, count: int) -> None:
        """
        Description:
            Saves today's count.

        Args:
            path: the counter file.
            count: the new count.
        """
        data = {CallLimit.DATE_KEY: CallLimitUtil.today(), CallLimit.COUNT_KEY: count}
        path.write_text(json.dumps(data), encoding="utf-8")


class WebCallUtil:
    """
    Description:
        Helpers for calls that come from the web page.
    """

    @staticmethod
    def settings_for(settings: Settings, participant: rtc.RemoteParticipant) -> Settings:
        """
        Description:
            Picks the call language for a web visitor: the language attribute on their token
            when it's supported, else English, because the page is English only.

        Args:
            settings: the hospital-wide settings.
            participant: the visitor who joined the room.

        Returns:
            The settings for this call.
        """
        language = participant.attributes.get(WebEvent.LANGUAGE_ATTRIBUTE, "")
        if language not in LanguageConstant.SUPPORTED:
            language = LanguageConstant.ENGLISH
        return replace(settings, default_language=language)

    @staticmethod
    async def publish(room: rtc.Room, event_type: str, **fields: float) -> None:
        """
        Description:
            Sends one event to the page as JSON on the Nalama data topic.

        Args:
            room: the call's room.
            event_type: one of the WebEvent types.
            fields: the event's numbers, if any.
        """
        payload = json.dumps({WebEvent.TYPE_KEY: event_type, **fields})
        await room.local_participant.publish_data(payload, reliable=True, topic=WebEvent.TOPIC)
