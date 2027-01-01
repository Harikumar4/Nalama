import os
from dataclasses import dataclass

from dotenv import load_dotenv

from config.constants import LanguageConstant, SettingDefault, SpeechProvider


@dataclass(frozen=True)
class Settings:
    """
    Description:
        The agent's settings for one call, read from environment variables.

    Args:
        agent_name: the name Asha introduces herself with.
        hospital_name: the hospital she calls on behalf of.
        default_language: the call language, `ta-IN` or `en-IN`.
        stt_provider: who turns the patient's speech into text, `sarvam` or `deepgram`.
        tts_provider_english: who speaks her English, `sarvam` or `deepgram`.
        tts_provider_tamil: who speaks her Tamil, `sarvam` or `deepgram`.
        tts_speaker: the Sarvam Bulbul v3 voice she speaks English with.
        tts_speaker_tamil: the Sarvam Bulbul v4 Flash persona she speaks Tamil with.
        deepgram_voice_english: the Deepgram Flux voice she speaks English with.
        deepgram_voice_tamil: the Deepgram Flux voice she speaks Tamil with.
        daily_call_limit: how many web calls she takes per day.
        patient_name: the cleaned name of the patient being called, only on a call from the
            patient's own page.
        questions: what to ask on this call, in order, each as its text and where it came
            from. Empty when the call has no list, and she then asks the four safety things.
        hospital_call: True only on a call from the patient's own page. The name can't tell,
            because a name with nothing speakable in it is cleaned to an empty one.
    """

    agent_name: str
    hospital_name: str
    default_language: str
    stt_provider: str
    tts_provider_english: str
    tts_provider_tamil: str
    tts_speaker: str
    tts_speaker_tamil: str
    deepgram_voice_english: str
    deepgram_voice_tamil: str
    daily_call_limit: int
    patient_name: str | None = None
    hospital_call: bool = False
    questions: tuple[tuple[str, str], ...] = ()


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
    def provider(name: str, default: str) -> str:
        """
        Description:
            Reads one speech provider setting. A missing key is caught here, before the call
            starts, rather than as silence in the middle of it.

        Args:
            name: the environment variable to read.
            default: the provider used when it is missing or blank.

        Returns:
            A supported SpeechProvider value.

        Raises:
            ValueError: the provider is not supported, or its API key is missing.
        """
        provider = (os.getenv(name) or default).strip().lower()
        if provider not in SpeechProvider.SUPPORTED:
            raise ValueError(f"{name} must be one of {SpeechProvider.SUPPORTED}, got {provider!r}")
        key = f"{provider.upper()}_API_KEY"
        if not os.getenv(key):
            raise ValueError(f"{name} is {provider}, but {key} is not set")
        return provider

    @staticmethod
    def load() -> Settings:
        """
        Description:
            Builds the settings for a call from environment variables, with defaults
            for anything missing or blank.

        Returns:
            The settings for this call.

        Raises:
            ValueError: DEFAULT_LANGUAGE is not a supported language, a provider is not
                supported or has no API key, or DAILY_CALL_LIMIT is not a whole number.
        """
        SettingsLoader.load_env()
        language = os.getenv("DEFAULT_LANGUAGE") or SettingDefault.LANGUAGE
        if language not in LanguageConstant.SUPPORTED:
            raise ValueError(
                f"DEFAULT_LANGUAGE must be one of {LanguageConstant.SUPPORTED}, got {language!r}"
            )
        limit = os.getenv("DAILY_CALL_LIMIT") or str(SettingDefault.DAILY_CALL_LIMIT)
        if not limit.isdigit():
            raise ValueError(f"DAILY_CALL_LIMIT must be a whole number, got {limit!r}")
        return Settings(
            agent_name=os.getenv("AGENT_NAME") or SettingDefault.AGENT_NAME,
            hospital_name=os.getenv("HOSPITAL_NAME") or SettingDefault.HOSPITAL_NAME,
            default_language=language,
            stt_provider=SettingsLoader.provider("STT_PROVIDER", SettingDefault.STT_PROVIDER),
            tts_provider_english=SettingsLoader.provider(
                "TTS_PROVIDER_ENGLISH", SettingDefault.TTS_PROVIDER_ENGLISH
            ),
            tts_provider_tamil=SettingsLoader.provider(
                "TTS_PROVIDER_TAMIL", SettingDefault.TTS_PROVIDER_TAMIL
            ),
            tts_speaker=os.getenv("TTS_SPEAKER") or SettingDefault.TTS_SPEAKER,
            tts_speaker_tamil=os.getenv("TTS_SPEAKER_TAMIL") or SettingDefault.TTS_SPEAKER_TAMIL,
            deepgram_voice_english=(
                os.getenv("DEEPGRAM_VOICE_ENGLISH") or SettingDefault.DEEPGRAM_VOICE_ENGLISH
            ),
            deepgram_voice_tamil=(
                os.getenv("DEEPGRAM_VOICE_TAMIL") or SettingDefault.DEEPGRAM_VOICE_TAMIL
            ),
            daily_call_limit=int(limit),
        )
