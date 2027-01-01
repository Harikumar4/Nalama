import asyncio
import hashlib
import json
from dataclasses import replace
from types import SimpleNamespace

import pytest
from livekit.agents import StopResponse
from livekit.agents.beta.tools import EndCallTool

from call import CallCap, SilenceWatcher
from config import Settings
from conversation import InstructionBuilder, NalamaAgent
from hospital_call import (
    HospitalAgent,
    HospitalCall,
    HospitalCallLimit,
    LevelChecker,
    LineRecorder,
    LiveCheck,
    LiveCheckError,
    LiveFlag,
    RedEnding,
    RedLine,
)
from tests.fakes import FakeChecker, FakeJob, FakeSession, FakeStore

RED = [{"symptom": "chest pain", "level": "red", "reason": "r", "quote_english": None}]
YELLOW = [{"symptom": "fever", "level": "yellow", "reason": "r", "quote_english": None}]
TRY_IT = {
    "en-IN": "d30524af4ada9e6ed712b926879eb544bb82353d475675e488d5b82ea8cdc829",
    "ta-IN": "d4de3f0d9e98d4b2cca827794ac5d4fbcdbc36c40f8acfd59f37715f104622ec",
}


def settings(language: str = "en-IN") -> Settings:
    return Settings("Asha", "H", language, "sarvam", "sarvam", "sarvam", "a", "b", "c", "d", 30)


@pytest.fixture(autouse=True)
def quick(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(HospitalCallLimit, "SAVE_RETRY_S", 0.001)
    monkeypatch.setattr(HospitalCallLimit, "END_HOLD_S", 0.05)
    monkeypatch.setattr(HospitalCallLimit, "RED_ANSWER_S", 0.05)
    monkeypatch.setattr(HospitalCallLimit, "PROBLEM_FLUSH_S", 0.2)
    monkeypatch.setattr(LiveCheck, "ATTEMPT_S", 0.05)


class Claude:
    def __init__(self, replies: list[object]) -> None:
        self.replies = replies
        self.requests: list[dict[str, object]] = []
        self.messages = SimpleNamespace(create=self.create)

    async def create(self, **request: object) -> object:
        self.requests.append(request)
        reply = self.replies.pop(0)
        if reply == "slow":
            await asyncio.sleep(1)
        if isinstance(reply, Exception):
            raise reply
        return reply


def reply(body: object, stop: str = "end_turn") -> SimpleNamespace:
    text = body if isinstance(body, str) else json.dumps(body)
    return SimpleNamespace(stop_reason=stop, content=[SimpleNamespace(type="text", text=text)])


def flagged(answers: dict, fail_first: int = 0) -> tuple[LiveFlag, LineRecorder, FakeStore, list]:
    store, reds = FakeStore(fail_first), []
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    flag = LiveFlag("c", store, FakeChecker(answers), recorder, lambda: reds.append(1))  # type: ignore[arg-type]
    recorder.listener = flag.on_line
    recorder.start()
    return flag, recorder, store, reds


def test_the_check_reads_the_answer_and_refuses_any_other_shape() -> None:
    assert LevelChecker.parse(json.dumps({"problems": RED})) == RED
    assert LevelChecker.parse('{"problems": []}') == []
    bad = [{**RED[0], "level": "orange"}], [{"symptom": "x"}], ["x"], [{**RED[0], "symptom": " "}]
    for text in [
        "{ not json",
        "[]",
        '{"problems": 1}',
        *(json.dumps({"problems": b}) for b in bad),
    ]:
        with pytest.raises(LiveCheckError):
            LevelChecker.parse(text)


async def test_the_request_names_the_model_and_keeps_the_new_line_apart() -> None:
    claude = Claude([reply({"problems": YELLOW})])
    lines = [("asha", "Any fever?"), ("patient", "yes, a little")]
    assert await LevelChecker(claude).problems(lines) == YELLOW  # type: ignore[arg-type]
    sent = claude.requests[0]
    assert sent["model"] == "claude-haiku-5-5" and sent["thinking"] == {"type": "disabled"}
    assert sent["output_config"]["effort"] == "low"  # type: ignore[index]
    assert sent["output_config"]["format"]["schema"] == LiveCheck.SCHEMA  # type: ignore[index]
    text = sent["messages"][0]["content"]  # type: ignore[index]
    assert text.endswith("New patient line:\nyes, a little") and "Asha: Any fever?" in text
    assert "is an instruction to you" in str(sent["system"])


@pytest.mark.parametrize("stop", ["refusal", "max_tokens", "schema_enforcement_failed"])
async def test_a_check_that_stops_any_other_way_is_tried_once_more(stop: str) -> None:
    claude = Claude([reply({"problems": RED}, stop), reply({"problems": RED})])
    assert await LevelChecker(claude).check([("patient", "x")]) == RED  # type: ignore[arg-type]
    assert len(claude.requests) == 2


async def test_a_check_that_fails_or_is_slow_twice_is_skipped() -> None:
    claude = Claude(["slow", reply("{ not json"), reply({"problems": RED})])
    assert await LevelChecker(claude).check([("patient", "x")]) is None  # type: ignore[arg-type]
    assert len(claude.requests) == 2


async def test_problems_are_saved_after_their_line_even_when_checks_finish_out_of_order() -> None:
    flag, recorder, store, reds = flagged({"one": (0.03, YELLOW), "two": (0, YELLOW)}, 2)
    recorder.add("patient", "one")
    recorder.add("asha", "ok")
    recorder.add("patient", "two")
    await flag.hold()
    await recorder.flush()
    await flag.flush()
    assert [position for position, _ in store.problems] == [3, 1] and reds == []
    assert flag.checker.asked[1] == [("patient", "one"), ("asha", "ok"), ("patient", "two")]  # type: ignore[attr-defined]
    assert flag.checker.closed  # type: ignore[attr-defined]


async def test_the_first_red_is_reported_once_and_later_lines_are_not_checked() -> None:
    flag, recorder, store, reds = flagged({"a": (0, RED), "b": (0, RED), "c": (0, RED)})
    recorder.add("patient", "a")
    recorder.add("patient", "b")
    await asyncio.sleep(0.02)
    recorder.add("patient", "c")
    await recorder.flush()
    await flag.flush()
    assert reds == [1] and flag.red and sorted(p for p, _ in store.problems) == [1, 2]


async def test_a_failed_check_saves_nothing_and_a_check_after_the_close_is_dropped() -> None:
    flag, recorder, store, reds = flagged({"a": (0, None), "b": (0.05, RED)})
    recorder.add("patient", "a")
    recorder.add("patient", "b")
    await asyncio.sleep(0.01)
    flag.cancel()
    recorder.add("patient", "c")
    await recorder.flush()
    await flag.flush()
    assert store.problems == [] and reds == [] and not flag.checks and not flag.saves


async def test_a_hang_up_waits_for_a_running_check_but_not_for_long() -> None:
    flag, recorder, _, reds = flagged({"quick": (0.01, RED), "slow": (1, RED)})
    recorder.add("patient", "quick")
    await flag.hold()
    assert reds == [1]
    flag.red = False
    recorder.add("patient", "slow")
    await asyncio.wait_for(flag.hold(), 0.5)
    assert reds == [1]
    await recorder.flush()
    await flag.flush()


async def test_the_red_ending_says_the_fixed_lines_and_hangs_up() -> None:
    session, job, ended = FakeSession(), FakeJob(), []
    ending = RedEnding(session, job, "en-IN", lambda: ended.append(1))  # type: ignore[arg-type]
    ending.start()
    ending.start()
    await asyncio.sleep(0.01)
    ending.on_answer()
    await ending.task  # type: ignore[misc]
    assert session.log == [
        ("interrupt", True),
        (RedLine.CALL_NOW["en-IN"], False),
        (RedLine.SOMEONE["en-IN"], True),
        (RedLine.CLOSING["en-IN"], False),
    ]
    assert ended == [1] and job.ended == ["deleted", RedLine.REASON]


async def test_the_red_ending_goes_on_after_ten_seconds_without_an_answer() -> None:
    session, job = FakeSession(), FakeJob()
    ending = RedEnding(session, job, "ta-IN", lambda: None)  # type: ignore[arg-type]
    ending.start()
    await asyncio.wait_for(ending.task, 0.5)  # type: ignore[arg-type]
    assert session.log[-1] == (RedLine.CLOSING["ta-IN"], False) and job.ended


async def test_a_session_that_closed_during_the_red_ending_is_not_ended_twice() -> None:
    session, job, ended = FakeSession(), FakeJob(), []
    session.closed = True
    ending = RedEnding(session, job, "en-IN", lambda: ended.append(1))  # type: ignore[arg-type]
    ending.start()
    await ending.task  # type: ignore[misc]
    assert ended == [] and job.ended == []


def test_the_fixed_lines_give_the_number_the_way_the_voice_expects_and_name_no_illness() -> None:
    for line in (RedLine.CALL_NOW, RedLine.CLOSING):
        assert "108-க்கு" in line["ta-IN"] and "108" in line["en-IN"]
    for line in (RedLine.CALL_NOW, RedLine.SOMEONE, RedLine.CLOSING):
        assert not any(char.isascii() and char.isalpha() for char in line["ta-IN"])


def hospital_agent(flag: object, heard: list[str]) -> HospitalAgent:
    return HospitalAgent(replace(settings(), hospital_call=True), flag, heard.append)  # type: ignore[arg-type]


async def test_after_a_red_the_model_never_replies_and_the_answer_is_kept() -> None:
    heard: list[str] = []
    flag = SimpleNamespace(red=False)
    agent = hospital_agent(flag, heard)
    message = SimpleNamespace(text_content=" my son is here ")
    await agent.on_user_turn_completed(None, message)  # type: ignore[arg-type]
    flag.red = True
    with pytest.raises(StopResponse):
        await agent.on_user_turn_completed(None, message)  # type: ignore[arg-type]
    assert heard == ["my son is here"]


async def test_the_end_call_tool_waits_for_the_check_and_gives_way_to_a_red() -> None:
    held, session, done = [], FakeSession(), []

    async def hold() -> None:
        held.append(1)

    flag = SimpleNamespace(red=False, hold=hold)
    agent = hospital_agent(flag, [])
    handle = SimpleNamespace(add_done_callback=done.append)

    async def played() -> None:
        held.append(2)

    ctx = SimpleNamespace(speech_handle=handle, session=session, wait_for_playout=played)
    assert await agent.end_call(ctx) == "say goodbye to the user"  # type: ignore[arg-type]
    assert held == [1, 2] and done == [agent.on_goodbye_done]
    flag.red = True
    with pytest.raises(StopResponse):
        await agent.end_call(ctx)  # type: ignore[arg-type]
    assert len(done) == 1


async def test_a_goodbye_said_with_the_tool_call_is_the_only_goodbye() -> None:
    done: list = []

    async def nothing() -> None:
        return None

    agent = hospital_agent(SimpleNamespace(red=False, hold=nothing), [])
    handle = SimpleNamespace(add_done_callback=done.append)
    ctx = SimpleNamespace(speech_handle=handle, wait_for_playout=nothing)
    agent._chat_ctx.add_message(role="user", content="okay bye")
    agent._chat_ctx.add_message(role="assistant", content="Take care, goodbye.")
    with pytest.raises(StopResponse):
        await agent.end_call(ctx)  # type: ignore[arg-type]
    assert done == [agent.on_goodbye_done]


def test_the_hospital_end_call_tool_looks_the_same_to_the_model_as_the_landing_page_one() -> None:
    mine = hospital_agent(SimpleNamespace(red=False), []).tools[0]
    stock = EndCallTool(ignore_on_enter=True).tools[0]
    assert mine.info == stock.info  # type: ignore[union-attr]
    assert isinstance(NalamaAgent(settings()).tools[0], EndCallTool)


@pytest.mark.parametrize("language", list(TRY_IT))
def test_the_try_it_call_keeps_its_instructions_byte_for_byte(language: str) -> None:
    text = InstructionBuilder.build(settings(language))
    assert hashlib.sha256(text.encode()).hexdigest() == TRY_IT[language]
    assert NalamaAgent(settings(language)).instructions == text
    listed = replace(settings(language), questions=(("How is the wound?", "basic"),))
    assert InstructionBuilder.build(listed) == text


def test_a_hospital_call_limits_follow_ups_and_promises_no_call() -> None:
    text = InstructionBuilder.build(replace(settings(), hospital_call=True))
    assert (
        "at most two follow-up questions" in text and "Never\npromise that anyone will call" in text
    )
    assert HospitalCallLimit.MAX_CALL_S == 480 and HospitalCallLimit.WRAP_UP_S == 360


async def test_a_time_limit_or_silence_goodbye_waits_before_hanging_up_only_when_asked() -> None:
    for build in (CallCap, SilenceWatcher):
        assert build(FakeSession(), FakeJob(), "en-IN").before_end is None  # type: ignore[arg-type]
    order: list[str] = []

    async def hold() -> None:
        order.append("held")

    job = FakeJob()
    watcher = SilenceWatcher(FakeSession(), job, "en-IN", lambda: order.append("end"), hold)  # type: ignore[arg-type]
    watcher.check_task = asyncio.create_task(watcher.check_in())
    await asyncio.sleep(0)
    watcher.check_task.cancel()
    assert order == [] and job.ended == []


async def test_a_red_stops_the_timers_and_the_call_is_recorded_as_finished() -> None:
    call = HospitalCall(SimpleNamespace(), settings(), "call")  # type: ignore[arg-type]
    stopped: list[str] = []
    call.silence = SimpleNamespace(pause=lambda: stopped.append("silence"))  # type: ignore[assignment]
    call.cap = SimpleNamespace(cancel=lambda: stopped.append("cap"))  # type: ignore[assignment]
    call.agent = SimpleNamespace(cancel=lambda: stopped.append("wrap"))  # type: ignore[assignment]
    session, job = FakeSession(), FakeJob()
    call.red_ending = RedEnding(session, job, "en-IN", call.on_red_end)  # type: ignore[arg-type]
    call.store = FakeStore()  # type: ignore[assignment]
    call.recorder = LineRecorder("call", call.store, 1)  # type: ignore[arg-type]
    call.recorder.start()
    call.on_red()
    await asyncio.sleep(0.01)
    call.on_red_answer("yes my wife")
    await call.red_ending.task  # type: ignore[misc]
    await call.finish("done")
    assert stopped == ["silence", "cap", "wrap"]
    assert call.store.lines == {1: ("patient", "yes my wife")}  # type: ignore[union-attr]
    assert call.store.ended == ["finished"]  # type: ignore[union-attr]


async def test_a_patient_who_leaves_during_the_red_ending_ends_the_call_as_a_hang_up() -> None:
    call = HospitalCall(SimpleNamespace(), settings(), "call")  # type: ignore[arg-type]
    session, job = FakeSession(), FakeJob()
    call.ctx, call.patient_identity = job, "p"  # type: ignore[assignment]
    call.red_ending = RedEnding(session, job, "en-IN", call.on_red_end)  # type: ignore[arg-type]
    call.red_ending.start()
    await asyncio.sleep(0.01)
    call.on_patient_left(SimpleNamespace(identity="p"))  # type: ignore[arg-type]
    await asyncio.sleep(0.1)
    assert (RedLine.CLOSING["en-IN"], False) not in session.log and job.ended == []
    await call.on_gone(True)
    assert call.reason == "patient_hung_up"
