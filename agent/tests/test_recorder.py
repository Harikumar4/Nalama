import pytest

from hospital_call import HospitalCallLimit, LineRecorder
from tests.fakes import FakeStore, item


@pytest.fixture(autouse=True)
def quick_retries(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(HospitalCallLimit, "SAVE_RETRY_S", 0.001)


async def test_lines_are_saved_in_the_order_they_were_said() -> None:
    store = FakeStore()
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("assistant", "Hello"))
    recorder.on_item(item("user", "Hi"))
    recorder.on_item(item("assistant", "How are you?"))
    await recorder.flush()
    assert store.lines == {1: ("asha", "Hello"), 2: ("patient", "Hi"), 3: ("asha", "How are you?")}


async def test_a_line_that_fails_is_tried_again_and_saved_once() -> None:
    store = FakeStore(fail_first=2)
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("user", "My knee hurts"))
    await recorder.flush()
    assert store.lines == {1: ("patient", "My knee hurts")}
    assert store.attempts == 3


async def test_a_line_that_never_saves_does_not_hold_up_the_next() -> None:
    store = FakeStore(fail_first=HospitalCallLimit.SAVE_ATTEMPTS)
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("user", "lost"))
    recorder.on_item(item("assistant", "kept"))
    await recorder.flush()
    assert store.lines == {2: ("asha", "kept")}


async def test_the_same_position_twice_never_makes_a_second_line() -> None:
    store = FakeStore()
    await store.save_line("c", 1, "asha", "first", "t")
    await store.save_line("c", 1, "asha", "again", "t")
    assert store.lines == {1: ("asha", "first")}


async def test_an_interrupted_reply_saves_only_the_words_that_were_heard() -> None:
    store = FakeStore()
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("assistant", "Are you taking"))
    await recorder.flush()
    assert store.lines[1] == ("asha", "Are you taking")


async def test_empty_lines_are_skipped_and_counting_continues_after_them() -> None:
    store = FakeStore()
    recorder = LineRecorder("c", store, 5)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("user", "   "))
    recorder.on_item(item("user", "pain"))
    await recorder.flush()
    assert store.lines == {5: ("patient", "pain")}


USER = {"end_of_turn_delay": 1.0, "transcription_delay": 0.2}
REPLY = {"llm_node_ttft": 0.7, "tts_node_ttfb": 0.3}


async def test_each_reply_gets_its_own_timing() -> None:
    store = FakeStore()
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("assistant", "Opening"))
    recorder.on_item(item("user", "Fine", USER))
    recorder.on_item(item("assistant", "Good", REPLY))
    await recorder.flush()
    assert store.timings == {
        3: {
            "end_of_speech": 1000,
            "stt": 200,
            "llm_first_word": 700,
            "tts_first_sound": 300,
            "total": 2000,
        }
    }


async def test_an_interrupted_reply_does_not_pass_its_timing_to_the_next_reply() -> None:
    store = FakeStore()
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("user", "First", USER))
    recorder.on_item(item("assistant", "Are you tak", {}))
    recorder.on_item(item("user", "Second", {"end_of_turn_delay": 2.0, "transcription_delay": 0.4}))
    recorder.on_item(item("assistant", "Right", REPLY))
    await recorder.flush()
    assert list(store.timings) == [4]
    assert store.timings[4]["end_of_speech"] == 2000


async def test_a_reply_with_no_patient_message_before_it_gets_no_timing() -> None:
    store = FakeStore()
    recorder = LineRecorder("c", store, 1)  # type: ignore[arg-type]
    recorder.start()
    recorder.on_item(item("assistant", "Opening", REPLY))
    await recorder.flush()
    assert store.timings == {}
