import asyncio
import hashlib
import logging
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace

import pytest
from aiohttp import web
from aiohttp.test_utils import TestServer

from config import Settings
from conversation.instruction import InstructionBuilder
from hospital_call import (
    CallStoreError,
    EndReason,
    HospitalCall,
    HospitalCallLimit,
    ReviewRequest,
    ReviewRequestError,
    ReviewSetting,
)
from tests.fakes import FakeStore

LANDING_TEXT = {
    ("en-IN", None): "d30524af4ada9e6ed712b926879eb544bb82353d475675e488d5b82ea8cdc829",
    ("en-IN", "Ravi"): "13f08c631d47880533c117d18df9cceff3975325062d3a7a024e84e8be30d061",
    ("ta-IN", None): "d4de3f0d9e98d4b2cca827794ac5d4fbcdbc36c40f8acfd59f37715f104622ec",
    ("ta-IN", "Ravi"): "661ee450e2f100f9907af29b7879e0a0df9b4803ae39fe56d3e9367f42785999",
}


class FakeReview(ReviewRequest):
    """
    Description:
        A review request that answers from a script and remembers when it was sent.
    """

    def __init__(self, answers: list[int | None], store: FakeStore | None = None) -> None:
        """
        Description:
            Prepares the fake.

        Args:
            answers: the status for each try in turn, where None is a website out of reach.
            store: the database, to note what was saved by the time of each try.
        """
        super().__init__("http://website", "secret")
        self.answers = answers
        self.store = store
        self.sent: list[tuple[str, list[str], bool]] = []

    async def post(self, call_id: str) -> int:
        """
        Description:
            Notes the try and gives the next scripted answer.

        Args:
            call_id: the call's id.

        Returns:
            The scripted status.

        Raises:
            ReviewRequestError: the script says the website is out of reach.
        """
        store = self.store
        self.sent.append(
            (call_id, list(store.ended) if store else [], bool(store and store.closed))
        )
        answer = self.answers.pop(0)
        if answer is None:
            raise ReviewRequestError("down")
        return answer


class EndFails(FakeStore):
    """
    Description:
        A database that can't record how a call ended.
    """

    async def end(self, call_id: str, reason: str) -> None:
        """
        Description:
            Fails like a database out of reach.

        Args:
            call_id: the call's id.
            reason: why the call ended.

        Raises:
            CallStoreError: always.
        """
        raise CallStoreError("down")


def settings(language: str = "en-IN", name: str | None = None) -> Settings:
    return Settings(
        "Asha", "H", language, "sarvam", "sarvam", "sarvam", "a", "b", "c", "d", 30, name
    )


def call(
    answers: list[int | None], store: FakeStore | None = None
) -> tuple[HospitalCall, FakeReview]:
    hospital = HospitalCall(SimpleNamespace(), settings(), "call-1")  # type: ignore[arg-type]
    hospital.store = store or FakeStore()  # type: ignore[assignment]
    review = FakeReview(answers, hospital.store)  # type: ignore[arg-type]
    hospital.review = review
    return hospital, review


@pytest.fixture(autouse=True)
def no_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(HospitalCallLimit, "REVIEW_RETRY_S", 0)
    monkeypatch.delenv(ReviewSetting.ENV_URL, raising=False)
    monkeypatch.delenv(ReviewSetting.ENV_SECRET, raising=False)


async def test_the_review_is_asked_for_once_and_only_after_the_end_is_saved() -> None:
    hospital, review = call([202])
    hospital.on_time_limit()
    await hospital.finish("done")
    assert review.sent == [("call-1", [EndReason.TIME_LIMIT], True)]


async def test_it_is_asked_for_when_the_patient_ended_the_call_or_the_end_was_not_saved() -> None:
    hospital, review = call([202])
    hospital.end_as(EndReason.PATIENT_HUNG_UP)
    await hospital.finish("patient_hung_up")
    failing, second = call([202], EndFails())
    await failing.finish("done")
    assert len(review.sent) == 1 and second.sent == [("call-1", [], True)]


@pytest.mark.parametrize(
    ("answers", "tries", "started"),
    [
        ([202], 1, True),
        ([None, 202], 2, True),
        ([503, 202], 2, True),
        ([500, None], 2, False),
        ([401, 202], 1, False),
        ([400, 202], 1, False),
        ([307, 202], 1, False),
    ],
)
async def test_only_a_website_out_of_reach_or_a_5xx_answer_is_tried_again_and_only_once(
    answers: list[int | None], tries: int, started: bool
) -> None:
    review = FakeReview(answers)
    assert await review.start("call-1") is started
    assert len(review.sent) == tries


async def test_a_review_that_can_not_be_started_never_breaks_the_ending() -> None:
    hospital, review = call([None, None])
    await hospital.finish("done")
    assert hospital.store.ended == [EndReason.ERROR] and len(review.sent) == 2  # type: ignore[union-attr]


async def test_a_website_that_never_answers_is_given_up_on(monkeypatch: pytest.MonkeyPatch) -> None:
    forever = asyncio.Event()

    async def hang(request: web.Request) -> web.Response:
        await forever.wait()
        return web.Response(status=202)

    monkeypatch.setattr(HospitalCallLimit, "REVIEW_ATTEMPT_S", 0.05)
    app = web.Application()
    app.router.add_post(ReviewSetting.PATH, hang)
    async with TestServer(app) as server:
        assert await ReviewRequest(str(server.make_url("")), "s").start("call-1") is False
        forever.set()


@pytest.mark.parametrize(("url", "secret"), [("", "s"), ("http://website", ""), (" ", " ")])
async def test_a_missing_setting_is_logged_once_and_the_ending_carries_on(
    url: str, secret: str, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    monkeypatch.setenv(ReviewSetting.ENV_URL, url)
    monkeypatch.setenv(ReviewSetting.ENV_SECRET, secret)
    hospital, _ = call([])
    hospital.review = None
    with caplog.at_level(logging.WARNING):
        await hospital.finish("done")
    assert hospital.store.ended == [EndReason.ERROR]  # type: ignore[union-attr]
    assert caplog.text.count("reviews are off") == 1


async def test_a_call_that_was_never_loaded_asks_for_no_review() -> None:
    hospital, review = call([202])
    assert await hospital.load() is None
    await hospital.record_error()
    assert review.sent == []


async def test_the_request_carries_the_call_id_and_the_secret_and_logs_neither_secret_nor_address(
    caplog: pytest.LogCaptureFixture,
) -> None:
    seen: list[tuple[str | None, object]] = []

    async def accept(request: web.Request) -> web.Response:
        seen.append((request.headers.get("Authorization"), await request.json()))
        return web.Response(status=202)

    app = web.Application()
    app.router.add_post(ReviewSetting.PATH, accept)
    async with TestServer(app) as server:
        with caplog.at_level(logging.DEBUG):
            assert await ReviewRequest(f"{server.make_url('')}", "s3cret-value").start("call-1")
    assert seen == [("Bearer s3cret-value", {"callId": "call-1"})]
    assert "s3cret-value" not in caplog.text


def test_only_a_call_from_the_patients_page_can_ask_for_a_review() -> None:
    entry = Path(__file__).parent.parent.joinpath("agent.py").read_text(encoding="utf-8")
    landing = entry.split("await HospitalCall(ctx, settings, call_id).run()")[1]
    assert "Review" not in landing and "finish" not in landing
    assert "shutdown_process_timeout=HospitalCallLimit.SHUTDOWN_S" in entry


def test_the_worst_ending_fits_inside_the_shutdown_limit() -> None:
    limit = HospitalCallLimit
    tries = limit.REVIEW_ATTEMPTS * limit.REVIEW_ATTEMPT_S + limit.REVIEW_RETRY_S
    assert tries <= limit.REVIEW_TIMEOUT_S == 10
    worst = limit.FLUSH_WAIT_S + limit.REQUEST_TIMEOUT_S + limit.REVIEW_TIMEOUT_S
    assert worst + 5 <= limit.SHUTDOWN_S == 30


@pytest.mark.parametrize(("language", "name"), list(LANDING_TEXT))
def test_a_landing_page_call_keeps_its_instructions_character_for_character(
    language: str, name: str | None
) -> None:
    text = InstructionBuilder.build(settings(language, name))
    assert hashlib.sha256(text.encode()).hexdigest() == LANDING_TEXT[(language, name)]


@pytest.mark.parametrize("name", ["Ravi", "", None])
def test_a_hospital_call_adds_the_four_safety_checks_even_without_a_name(name: str | None) -> None:
    landing = InstructionBuilder.build(settings("en-IN", name))
    hospital = InstructionBuilder.build(replace(settings("en-IN", name), hospital_call=True))
    added = hospital.removeprefix(landing)
    assert hospital.startswith(landing) and added.startswith("\n\nBefore you say goodbye")
    assert all(word in added for word in ("wound", "pain", "fever", "medicines", "emergency"))
    assert "one at a time" in added and "already answered" in added
