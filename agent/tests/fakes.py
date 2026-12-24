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
