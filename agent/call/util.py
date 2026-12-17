import json
import logging
import os
import time
from dataclasses import replace
from datetime import date
from pathlib import Path
from typing import TextIO

try:
    import msvcrt
except ImportError:
    msvcrt = None
    import fcntl

from livekit import rtc

from call.constants import CallLimit, WebEvent
from config import LanguageConstant, Settings

logger = logging.getLogger(__name__)


class CallLogLockError(Exception):
    """
    Description:
        The call log's lock could not be taken in time.
    """


class CallLimitUtil:
    """
    Description:
        Reads and appends to the file that records today's web calls. Each job runs in its own
        process, and on Windows two appends at the same instant can lose one, so the read and
        the append happen under a lock on the file itself.
    """

    @staticmethod
    def log_path() -> Path:
        """
        Description:
            Where the call log lives: next to `agent.py`, gitignored.

        Returns:
            The log file's path.
        """
        return Path(__file__).resolve().parents[1] / CallLimit.LOG_FILE

    @staticmethod
    def today() -> str:
        """
        Description:
            Today's date, the key every call is counted under.

        Returns:
            The date as YYYY-MM-DD.
        """
        return date.today().isoformat()

    @staticmethod
    def count_lines(text: str) -> int:
        """
        Description:
            Counts the lines in the log that carry today's date. Any other line, such as another
            day's or one torn by a crash mid-write, is ignored.

        Args:
            text: the whole log.

        Returns:
            Today's count.
        """
        today = CallLimitUtil.today()
        return sum(1 for line in text.splitlines() if line.strip() == today)

    @staticmethod
    def read_count(path: Path) -> int:
        """
        Description:
            How many web calls were taken today. A missing file counts as zero.

        Args:
            path: the call log.

        Returns:
            Today's count.
        """
        if not path.exists():
            return 0
        return CallLimitUtil.count_lines(path.read_text(encoding="utf-8", errors="replace"))

    @staticmethod
    def claim_slot(path: Path, limit: int) -> tuple[bool, int]:
        """
        Description:
            Under a lock on the log, counts today's calls and, if one is left, records this one.
            A torn last line gets its own line ending first, so it can't merge with the new one.

        Args:
            path: the call log.
            limit: today's allowance.

        Returns:
            Whether the call may go ahead, and today's count including it if so.
        """
        with path.open("a+", encoding="utf-8", errors="replace") as log:
            CallLimitUtil.lock(log)
            try:
                log.seek(0)
                text = log.read()
                count = CallLimitUtil.count_lines(text)
                if count >= limit:
                    return False, count
                log.seek(0, os.SEEK_END)
                if text and not text.endswith("\n"):
                    log.write("\n")
                log.write(CallLimitUtil.today() + "\n")
                log.flush()
                return True, count + 1
            finally:
                CallLimitUtil.unlock(log)

    @staticmethod
    def lock(log: TextIO) -> None:
        """
        Description:
            Takes an exclusive lock on the log, waiting for whoever holds it. On Windows the
            blocking lock gives up after ten tries a second apart, so it polls a non-blocking
            one instead, until LOCK_TIMEOUT_S.

        Args:
            log: the open log file.

        Raises:
            CallLogLockError: the lock stayed taken for LOCK_TIMEOUT_S.
        """
        if msvcrt is None:
            fcntl.flock(log.fileno(), fcntl.LOCK_EX)
            return
        deadline = time.monotonic() + CallLimit.LOCK_TIMEOUT_S
        while True:
            log.seek(0)
            try:
                msvcrt.locking(log.fileno(), msvcrt.LK_NBLCK, CallLimit.LOCK_BYTES)
                return
            except OSError:
                if time.monotonic() >= deadline:
                    raise CallLogLockError("Call log stayed locked.") from None
                time.sleep(CallLimit.LOCK_RETRY_S)

    @staticmethod
    def unlock(log: TextIO) -> None:
        """
        Description:
            Releases the lock taken by lock.

        Args:
            log: the open log file.
        """
        if msvcrt is not None:
            log.seek(0)
            msvcrt.locking(log.fileno(), msvcrt.LK_UNLCK, CallLimit.LOCK_BYTES)
        else:
            fcntl.flock(log.fileno(), fcntl.LOCK_UN)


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
