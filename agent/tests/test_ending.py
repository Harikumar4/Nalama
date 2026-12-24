import asyncio
import inspect
from types import SimpleNamespace

import pytest
from livekit import rtc
from livekit.agents import AgentSession
from livekit.agents.voice.events import CloseEvent, CloseReason

from call import SilenceWatcher
from config import Settings
from hospital_call import DropWatcher, EndReason, HospitalCall, HospitalCallLimit, ReviewSetting
from tests.fakes import FakeStore, item


def make() -> HospitalCall:
    settings = Settings("Asha", "H", "en-IN", "sarvam", "sarvam", "sarvam", "a", "b", "c", "d", 30)
    return HospitalCall(SimpleNamespace(), settings, "call")  # type: ignore[arg-type]


def closed(reason: CloseReason) -> CloseEvent:
    return CloseEvent(reason=reason)


@pytest.mark.parametrize(
    ("reason", "expected"),
    [
        (CloseReason.USER_INITIATED, EndReason.FINISHED),
        (CloseReason.TASK_COMPLETED, EndReason.FINISHED),
        (CloseReason.ERROR, EndReason.ERROR),
        (CloseReason.PARTICIPANT_DISCONNECTED, None),
        (CloseReason.JOB_SHUTDOWN, None),
    ],
)
def test_each_real_close_reason_maps_to_why_the_call_ended(
    reason: CloseReason, expected: str | None
) -> None:
    call = make()
    call.on_close(closed(reason))
    assert call.reason == expected


def test_the_end_call_tool_closes_the_session_as_user_initiated() -> None:
    assert "CloseReason.USER_INITIATED" in inspect.getsource(AgentSession.shutdown)


def test_the_first_reason_is_the_one_kept() -> None:
    call = make()
    call.on_silent()
    call.on_time_limit()
    call.on_close(closed(CloseReason.USER_INITIATED))
    assert call.reason == EndReason.SILENT


async def test_a_call_that_stops_for_no_known_reason_is_recorded_as_an_error() -> None:
    call = make()
    call.store = FakeStore()  # type: ignore[assignment]
    await call.finish("job stopped")
    assert call.store.ended == [EndReason.ERROR]  # type: ignore[union-attr]


async def test_time_limit_is_recorded_when_the_job_shuts_down() -> None:
    call = make()
    call.store = FakeStore()  # type: ignore[assignment]
    call.on_time_limit()
    await call.finish("done")
    assert call.store.ended == [EndReason.TIME_LIMIT]  # type: ignore[union-attr]


async def test_a_call_that_could_not_be_loaded_is_recorded_as_failed_at_once() -> None:
    call = make()
    call.store = FakeStore()  # type: ignore[assignment]
    assert await call.load() is None
    await call.record_error()
    assert call.store.ended == [EndReason.ERROR]  # type: ignore[union-attr]


class Silence:
    def __init__(self) -> None:
        self.paused = False

    def pause(self) -> None:
        self.paused = True

    def resume(self) -> None:
        self.paused = False


class Room:
    name = "room"

    def __init__(self) -> None:
        self.handlers: dict[str, object] = {}
        self.remote_participants: dict[str, object] = {"p": object()}

    def on(self, name: str, handler: object) -> None:
        self.handlers[name] = handler


def person(reason: rtc.DisconnectReason.ValueType) -> SimpleNamespace:
    return SimpleNamespace(identity="p", disconnect_reason=reason)


def watcher(going: bool | None, log: list[str]) -> tuple[DropWatcher, Silence]:
    silence = Silence()

    async def still_going() -> bool | None:
        return going

    async def back() -> None:
        log.append("back")

    async def gone(on_purpose: bool) -> None:
        log.append("purpose" if on_purpose else "dropped")

    drop = DropWatcher(Room(), "p", silence, still_going, back, gone)  # type: ignore[arg-type]
    return drop, silence


@pytest.fixture(autouse=True)
def short_wait(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(HospitalCallLimit, "DROP_WAIT_S", 0.05)
    monkeypatch.delenv(ReviewSetting.ENV_URL, raising=False)
    monkeypatch.delenv(ReviewSetting.ENV_SECRET, raising=False)


@pytest.mark.parametrize(
    "reason",
    [rtc.DisconnectReason.CLIENT_INITIATED, rtc.DisconnectReason.CONNECTION_TIMEOUT],
)
async def test_a_patient_the_database_says_is_finished_ends_the_call_at_once(
    reason: rtc.DisconnectReason.ValueType,
) -> None:
    log: list[str] = []
    drop, _ = watcher(False, log)
    drop.on_left(person(reason))  # type: ignore[arg-type]
    await asyncio.sleep(0.01)
    assert log == ["purpose"]


@pytest.mark.parametrize("going", [True, None])
@pytest.mark.parametrize(
    "reason",
    [rtc.DisconnectReason.CLIENT_INITIATED, rtc.DisconnectReason.CONNECTION_TIMEOUT],
)
async def test_a_patient_who_may_still_be_on_the_call_gets_the_full_wait_then_dropped(
    going: bool | None, reason: rtc.DisconnectReason.ValueType
) -> None:
    log: list[str] = []
    drop, silence = watcher(going, log)
    drop.on_left(person(reason))  # type: ignore[arg-type]
    await asyncio.sleep(0.01)
    assert log == [] and silence.paused
    await asyncio.sleep(0.1)
    assert log == ["dropped"]


async def test_a_patient_who_left_before_the_watcher_started_is_handled_as_a_leave() -> None:
    log: list[str] = []
    drop, silence = watcher(True, log)
    drop.room.remote_participants.clear()  # type: ignore[attr-defined]
    drop.attach()
    await asyncio.sleep(0.01)
    assert silence.paused
    await asyncio.sleep(0.1)
    assert log == ["dropped"]


async def test_a_patient_who_is_still_there_when_the_watcher_starts_is_left_alone() -> None:
    log: list[str] = []
    drop, silence = watcher(True, log)
    drop.attach()
    await asyncio.sleep(0.1)
    assert log == [] and not silence.paused


async def test_a_patient_who_comes_back_in_time_is_welcomed_and_the_call_goes_on() -> None:
    log: list[str] = []
    drop, silence = watcher(True, log)
    drop.on_left(person(rtc.DisconnectReason.CONNECTION_TIMEOUT))  # type: ignore[arg-type]
    await asyncio.sleep(0.01)
    drop.on_joined(person(rtc.DisconnectReason.UNKNOWN_REASON))  # type: ignore[arg-type]
    await asyncio.sleep(0.1)
    assert log == ["back"] and not silence.paused


async def test_someone_else_leaving_changes_nothing() -> None:
    log: list[str] = []
    drop, silence = watcher(False, log)
    drop.on_left(SimpleNamespace(identity="agent", disconnect_reason=0))  # type: ignore[arg-type]
    await asyncio.sleep(0.01)
    assert log == [] and not silence.paused


async def test_a_patient_who_left_on_purpose_and_one_who_dropped_are_told_apart() -> None:
    for on_purpose, expected in [(True, EndReason.PATIENT_HUNG_UP), (False, EndReason.DROPPED)]:
        call = make()
        call.ctx = SimpleNamespace(delete_room=_done, shutdown=lambda reason: None)  # type: ignore[assignment]
        await call.on_gone(on_purpose)
        assert call.reason == expected


async def _done() -> None:
    return None


def test_the_silence_watcher_can_be_paused() -> None:
    assert callable(SilenceWatcher.pause) and callable(SilenceWatcher.resume)


async def test_the_question_is_repeated_after_a_return_and_not_the_apology() -> None:
    call = make()
    said: list[str] = []

    async def say(text: str) -> None:
        said.append(text)
        call.remember_question(item("assistant", text))  # type: ignore[arg-type]

    call.session = SimpleNamespace(say=say)  # type: ignore[assignment]
    call.remember_question(item("assistant", "Any fever today?"))  # type: ignore[arg-type]
    await call.on_back()
    await call.on_back()
    assert said == ["Sorry, we got cut off.", "Any fever today?"] * 2
