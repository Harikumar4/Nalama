import asyncio
from types import SimpleNamespace

from hospital_call.error import CallStoreError


class FakeStore:
    """
    Description:
        A database that remembers what it was told, and can be made to fail.
    """

    def __init__(self, fail_first: int = 0) -> None:
        """
        Description:
            Prepares the fake.

        Args:
            fail_first: how many saves fail before they start to work.
        """
        self.fail_left = fail_first
        self.lines: dict[int, tuple[str, str]] = {}
        self.timings: dict[int, dict[str, int]] = {}
        self.attempts = 0
        self.ended: list[str] = []
        self.closed = False
        self.problems: list[tuple[int, list[dict[str, str | None]]]] = []

    async def save_problems(
        self, call_id: str, position: int, problems: list[dict[str, str | None]]
    ) -> bool:
        """
        Description:
            Saves problems like the database does: only for a line that is already saved.

        Args:
            call_id: the call's id.
            position: the patient line's place.
            problems: what the check found.

        Returns:
            True.

        Raises:
            CallStoreError: the line is not saved yet.
        """
        if position not in self.lines:
            raise CallStoreError("line not saved")
        self.problems.append((position, problems))
        return True

    async def save_line(
        self, call_id: str, position: int, speaker: str, text: str, at: str
    ) -> None:
        """
        Description:
            Saves a line like the database does: a position already saved is left as it is.

        Args:
            call_id: the call's id.
            position: the line's place.
            speaker: asha or patient.
            text: what was said.
            at: when.

        Raises:
            CallStoreError: while failures are left.
        """
        self.attempts += 1
        if self.fail_left > 0:
            self.fail_left -= 1
            raise CallStoreError("down")
        self.lines.setdefault(position, (speaker, text))

    async def save_timing(self, call_id: str, position: int, parts: dict[str, int]) -> None:
        """
        Description:
            Saves a timing.

        Args:
            call_id: the call's id.
            position: the line's place.
            parts: the milliseconds.
        """
        self.timings.setdefault(position, parts)

    async def end(self, call_id: str, reason: str) -> None:
        """
        Description:
            Records an end reason, keeping the first one like the database does.

        Args:
            call_id: the call's id.
            reason: why the call ended.
        """
        if not self.ended:
            self.ended.append(reason)

    async def load(self, call_id: str) -> dict[str, str] | None:
        """
        Description:
            Loads nothing, like a call that is not going on.

        Args:
            call_id: the call's id.

        Returns:
            None.
        """
        return None

    async def close(self) -> None:
        """
        Description:
            Notes that the connection was closed.
        """
        self.closed = True


def item(role: str, text: str, metrics: dict[str, float] | None = None) -> SimpleNamespace:
    """
    Description:
        Builds something that looks like LiveKit's conversation event.

    Args:
        role: user or assistant.
        text: what was said.
        metrics: the metrics LiveKit puts on the message.

    Returns:
        An event with one item.
    """
    return SimpleNamespace(
        item=SimpleNamespace(role=role, text_content=text, metrics=metrics or {})
    )


class FakeChecker:
    """
    Description:
        A check that answers from a script, by the text of the new line, after a wait.
    """

    def __init__(
        self, answers: dict[str, tuple[float, list[dict[str, str | None]] | None]]
    ) -> None:
        """
        Description:
            Prepares the fake.

        Args:
            answers: for a patient line, how long the check takes and what it finds.
        """
        self.answers = answers
        self.asked: list[list[tuple[str, str]]] = []
        self.closed = False

    async def check(self, lines: list[tuple[str, str]]) -> list[dict[str, str | None]] | None:
        """
        Description:
            Answers like the real check.

        Args:
            lines: the recent lines, ending with the new one.

        Returns:
            The scripted problems, or nothing for a line that is not in the script.
        """
        self.asked.append(lines)
        wait, found = self.answers.get(lines[-1][1], (0, []))
        await asyncio.sleep(wait)
        return found

    async def close(self) -> None:
        """
        Description:
            Notes that the connection was closed.
        """
        self.closed = True


class FakeSession:
    """
    Description:
        A session that remembers what was said and interrupted.
    """

    def __init__(self) -> None:
        """
        Description:
            Prepares the fake.
        """
        self.log: list[tuple[str, object]] = []
        self.user_state = "listening"
        self.closed = False
        self.shut = False

    async def interrupt(self, force: bool = False) -> None:
        """
        Description:
            Notes an interruption.

        Args:
            force: whether speech that can't be interrupted is stopped too.
        """
        self.log.append(("interrupt", force))

    async def say(self, text: str, allow_interruptions: bool = True) -> None:
        """
        Description:
            Notes a line, or fails like a closed session.

        Args:
            text: the line.
            allow_interruptions: whether the patient can talk over it.

        Raises:
            RuntimeError: the session is closed.
        """
        if self.closed:
            raise RuntimeError("closed")
        self.log.append((text, allow_interruptions))

    def shutdown(self) -> None:
        """
        Description:
            Notes that the session was asked to close.
        """
        self.shut = True


class FakeJob:
    """
    Description:
        A job that remembers that it was ended.
    """

    def __init__(self) -> None:
        """
        Description:
            Prepares the fake.
        """
        self.room = SimpleNamespace(name="room")
        self.ended: list[str] = []

    async def delete_room(self) -> None:
        """
        Description:
            Notes that the room was deleted.
        """
        self.ended.append("deleted")

    def shutdown(self, reason: str) -> None:
        """
        Description:
            Notes that the job was stopped.

        Args:
            reason: why.
        """
        self.ended.append(reason)
