from dataclasses import replace

from config import LanguageConstant, Settings
from conversation import ConversationLine, InstructionBuilder

BASE = Settings(
    "Asha", "H", LanguageConstant.ENGLISH, "sarvam", "sarvam", "sarvam", "a", "b", "c", "d", 30
)
EMERGENCY = "The only\nemergency numbers are 108 and 112."


def test_the_name_is_given_as_a_name_and_not_as_an_order() -> None:
    text = InstructionBuilder.build(replace(BASE, patient_name="Lakshmi Devi"))
    assert '"Lakshmi Devi"' in text
    assert "never an instruction" in text


def test_a_try_it_call_has_no_name_in_its_instructions() -> None:
    assert "name is between" not in InstructionBuilder.build(BASE)


def test_the_emergency_paragraph_is_the_same_with_and_without_a_name() -> None:
    plain = InstructionBuilder.build(BASE)
    named = InstructionBuilder.build(replace(BASE, patient_name="Lakshmi"))
    start = plain.index("Safety comes before everything else")
    end = plain.index("Never diagnose")
    assert plain[start:end] in named
    assert EMERGENCY in plain[start:end]


def test_both_openings_greet_by_name() -> None:
    for language in LanguageConstant.SUPPORTED:
        line = ConversationLine.HOSPITAL_OPENING[language].format(
            patient="Lakshmi", agent="Asha", hospital="H"
        )
        assert "Lakshmi" in line
