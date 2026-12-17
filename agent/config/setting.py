import os
from dataclasses import dataclass

from dotenv import load_dotenv

from config.constants import LanguageConstant, SettingDefault


@dataclass(frozen=True)
class Settings:
    """
    Description:
        The agent's settings for one call, read from environment variables.

    Args:
        agent_name: the name Asha introduces herself with.
        hospital_name: the hospital she calls on behalf of.
        default_language: the call language, `ta-IN` or `en-IN`.
        tts_speaker: the Sarvam Bulbul v3 voice she speaks English with.
        tts_speaker_tamil: the Sarvam Bulbul v4 Flash persona she speaks Tamil with.
        daily_call_limit: how many web calls she takes per day.
    """

    agent_name: str
    hospital_name: str
    default_language: str
    tts_speaker: str
    tts_speaker_tamil: str
    daily_call_limit: int


class SettingsLoader:
    """
    Description:
        Reads `.env` into environment variables and builds `Settings` from them.
    """

    @staticmethod
    def load_env() -> None:
        """
        Description:
            Copies the values in `.env` into environment variables.
            Child processes started for each call inherit them.
        """
        load_dotenv()

    @staticmethod
    def load() -> Settings:
        """
        Description:
            Builds the settings for a call from environment variables, with defaults
            for anything missing.

        Returns:
            The settings for this call.

        Raises:
            ValueError: DEFAULT_LANGUAGE is not a supported language, or DAILY_CALL_LIMIT is
                not a whole number.
        """
        SettingsLoader.load_env()
        language = os.getenv("DEFAULT_LANGUAGE", SettingDefault.LANGUAGE)
        if language not in LanguageConstant.SUPPORTED:
            raise ValueError(
                f"DEFAULT_LANGUAGE must be one of {LanguageConstant.SUPPORTED}, got {language!r}"
            )
        limit = os.getenv("DAILY_CALL_LIMIT", str(SettingDefault.DAILY_CALL_LIMIT))
        if not limit.isdigit():
            raise ValueError(f"DAILY_CALL_LIMIT must be a whole number, got {limit!r}")
        return Settings(
            agent_name=os.getenv("AGENT_NAME", SettingDefault.AGENT_NAME),
            hospital_name=os.getenv("HOSPITAL_NAME", SettingDefault.HOSPITAL_NAME),
            default_language=language,
            tts_speaker=os.getenv("TTS_SPEAKER", SettingDefault.TTS_SPEAKER),
            tts_speaker_tamil=os.getenv("TTS_SPEAKER_TAMIL", SettingDefault.TTS_SPEAKER_TAMIL),
            daily_call_limit=int(limit),
        )
