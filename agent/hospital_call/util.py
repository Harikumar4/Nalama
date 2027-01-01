import json
import unicodedata
from datetime import UTC, datetime

from config import LanguageConstant
from hospital_call.constants import CallMetadata, HospitalCallLimit


class HospitalCallUtil:
    """
    Description:
        Small helpers for a call from the patient's page.
    """

    @staticmethod
    def call_id(metadata: str) -> str | None:
        """
        Description:
            Reads the call id a patient-page call carries in its job metadata. A call without
            one is a "Try it" call from the landing page.

        Args:
            metadata: the job's metadata text, possibly empty.

        Returns:
            The call id, or None when there is none.
        """
        try:
            parsed = json.loads(metadata) if metadata else None
        except ValueError:
            return None
        if not isinstance(parsed, dict):
            return None
        value = parsed.get(CallMetadata.CALL_ID_KEY)
        return value if isinstance(value, str) and value else None

    @staticmethod
    def clean_name(name: str) -> str:
        """
        Description:
            Makes a patient's name safe to speak and to put in the model's instructions: one
            line, only letters (with their vowel marks), digits, spaces and . ' -, and at most
            NAME_MAX characters.

        Args:
            name: the name as saved.

        Returns:
            The cleaned name, possibly empty.
        """
        flat = "".join(
            char if unicodedata.category(char)[0] in "LMN" or char in ".'-" else " "
            for char in name
        )
        words = " ".join(flat.split())
        return words[: HospitalCallLimit.NAME_MAX].strip()

    @staticmethod
    def questions(value: object) -> tuple[tuple[str, str], ...]:
        """
        Description:
            Reads the call's list of questions as the database sends it. Each text is put on one
            line, loses its double quotation marks and is cut to QUESTION_MAX, so it stays
            inside the quotation marks the instructions put around it. A list that is missing
            or not in the expected shape gives no questions, and the call then runs on the four
            safety questions as before.

        Args:
            value: what the database sent under questions, possibly nothing.

        Returns:
            Each question's text and source, in asking order.
        """
        if not isinstance(value, list):
            return ()
        rows: list[tuple[str, str]] = []
        for item in value:
            if not isinstance(item, dict):
                return ()
            text, source = item.get("question"), item.get("source")
            if not isinstance(text, str) or not isinstance(source, str):
                return ()
            clean = " ".join(text.replace('"', "'").split())[: HospitalCallLimit.QUESTION_MAX]
            if clean:
                rows.append((clean.strip(), source))
        return tuple(rows[: HospitalCallLimit.QUESTIONS_MAX])

    @staticmethod
    def language_code(language: str | None) -> str:
        """
        Description:
            Turns the database's language, ta or en, into the agent's language code.

        Args:
            language: ta, en or None.

        Returns:
            ta-IN for ta, otherwise en-IN.
        """
        return LanguageConstant.TAMIL if language == "ta" else LanguageConstant.ENGLISH

    @staticmethod
    def now() -> str:
        """
        Description:
            The current time for a transcript line.

        Returns:
            An ISO time in UTC.
        """
        return datetime.now(UTC).isoformat()
