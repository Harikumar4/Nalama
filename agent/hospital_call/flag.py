import asyncio
import logging
from collections.abc import Callable, Coroutine
from typing import Any

from hospital_call.constants import CallMetadata, HospitalCallLimit, LiveCheck
from hospital_call.error import CallStoreError
from hospital_call.level import LevelChecker
from hospital_call.recorder import LineRecorder, SavedLine
from hospital_call.store import CallStore

logger = logging.getLogger(__name__)


class LiveFlag:
    """
    Description:
        Flags problems while the call is going on. Every line the patient says gets its own
        check, which runs beside Asha's reply and never delays it. Problems are saved once the
        line itself is saved, each line by itself, so a slow check of an earlier line never
        holds up a later one. The first red problem is reported at once, before anything is
        saved, and a red never goes back: later lines are no longer checked, because the fixed
        ending is already running and the review after the call reads everything.
    """

    def __init__(
        self,
        call_id: str,
        store: CallStore,
        checker: LevelChecker,
        recorder: LineRecorder,
        on_red: Callable[[], None],
    ) -> None:
        """
        Description:
            Prepares the flag for one call. Give on_line to the recorder to start it.

        Args:
            call_id: the call's id.
            store: the database.
            checker: reads one patient line and lists its problems.
            recorder: tells when a line has been saved.
            on_red: called once, the moment the first red problem is found.
        """
        self.call_id = call_id
        self.store = store
        self.checker = checker
        self.recorder = recorder
        self.on_red = on_red
        self.red = False
        self.closed = False
        self.lines: list[tuple[str, str]] = []
        self.checks: set[asyncio.Task[None]] = set()
        self.saves: set[asyncio.Task[None]] = set()

    def on_line(self, line: SavedLine) -> None:
        """
        Description:
            Remembers a line for context and starts a check when the patient said it.

        Args:
            line: the line the recorder has just queued.
        """
        self.lines.append((line.speaker, line.text))
        del self.lines[: -LiveCheck.RECENT_LINES]
        if line.speaker != CallMetadata.SPEAKER_PATIENT or self.red or self.closed:
            return
        self.spawn(self.checks, self.check(line.position, list(self.lines)))

    def spawn(self, group: set[asyncio.Task[None]], work: Coroutine[Any, Any, None]) -> None:
        """
        Description:
            Runs work in the background and keeps it in its group until it finishes.

        Args:
            group: the checks or the saves.
            work: the coroutine to run.
        """
        task = asyncio.create_task(work)
        group.add(task)
        task.add_done_callback(group.discard)

    async def check(self, position: int, lines: list[tuple[str, str]]) -> None:
        """
        Description:
            Checks one patient line. A red is reported before this returns, so that whoever is
            waiting for the check finds the fixed ending already started.

        Args:
            position: the line's position in the call.
            lines: the recent lines, ending with this one.
        """
        problems = await self.checker.check(lines)
        if not problems or self.closed:
            return
        if not self.red and any(problem["level"] == LiveCheck.RED for problem in problems):
            self.red = True
            logger.info("[LiveFlag.check] red | call=%s position=%s", self.call_id, position)
            self.on_red()
        self.spawn(self.saves, self.save(position, problems))

    async def save(self, position: int, problems: list[dict[str, str | None]]) -> None:
        """
        Description:
            Saves one line's problems after the line itself, trying SAVE_ATTEMPTS times. The
            database ignores a line sent twice, so a retry never doubles a problem.

        Args:
            position: the line's position in the call.
            problems: what the check found in it.
        """
        await self.recorder.saved(position)
        wait = HospitalCallLimit.SAVE_RETRY_S
        for attempt in range(1, HospitalCallLimit.SAVE_ATTEMPTS + 1):
            try:
                await self.store.save_problems(self.call_id, position, problems)
                return
            except CallStoreError:
                logger.warning(
                    "[LiveFlag.save] not saved | call=%s position=%s attempt=%s",
                    self.call_id,
                    position,
                    attempt,
                )
                if attempt < HospitalCallLimit.SAVE_ATTEMPTS:
                    await asyncio.sleep(wait)
                    wait *= 2
        logger.error("[LiveFlag.save] gave up | call=%s position=%s", self.call_id, position)

    async def hold(self) -> None:
        """
        Description:
            Waits up to END_HOLD_S for checks that are still running, before a hang-up. The
            caller then looks at red, or has already been stopped by the fixed ending.
        """
        if self.checks:
            await asyncio.wait(set(self.checks), timeout=HospitalCallLimit.END_HOLD_S)

    def cancel(self) -> None:
        """
        Description:
            Stops every check, for a call that has closed. Problems already found are still
            saved.
        """
        self.closed = True
        for task in set(self.checks):
            task.cancel()

    async def flush(self) -> None:
        """
        Description:
            Runs when the job shuts down: stops the checks, waits up to PROBLEM_FLUSH_S for
            problems being saved, stops what is left and closes the connection to Claude.
        """
        self.cancel()
        if self.saves:
            _, late = await asyncio.wait(set(self.saves), timeout=HospitalCallLimit.PROBLEM_FLUSH_S)
            for task in late:
                task.cancel()
            if late:
                logger.warning("[LiveFlag.flush] problems left unsaved | call=%s", self.call_id)
        await self.checker.close()
