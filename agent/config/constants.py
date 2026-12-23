import os


class LanguageConstant:
    """
    Description:
        Languages Asha can speak, as language codes.
        Language is a hospital-wide default. A per-patient override comes later.
    """

    TAMIL = "ta-IN"
    ENGLISH = "en-IN"
    SUPPORTED = (TAMIL, ENGLISH)


class SpeechProvider:
    """
    Description:
        The companies that can be Asha's ears and voice. Hearing and voice are chosen
        separately, and each language has its own voice setting.
    """

    SARVAM = "sarvam"
    DEEPGRAM = "deepgram"
    SUPPORTED = (SARVAM, DEEPGRAM)


class DispatchName:
    """
    Description:
        The name Asha's agent server registers under, which the page's token uses to dispatch
        her into a room. Fixed on purpose and separate from AGENT_NAME, so renaming her never
        breaks dispatch. DISPATCH_NAME overrides it, so a laptop can register as nalama-dev and
        never take the live agent's calls. The dashboard reads the same variable.
    """

    DEFAULT = "nalama"
    ENV = "DISPATCH_NAME"

    @staticmethod
    def current() -> str:
        """
        Description:
            Reads the dispatch name. The environment must be loaded first.

        Returns:
            DISPATCH_NAME when it is set, otherwise nalama.
        """
        return os.getenv(DispatchName.ENV, "").strip() or DispatchName.DEFAULT


class SettingDefault:
    """
    Description:
        Values used when the matching variable is missing from `.env`.
        The agent's name and hospital are settings, never hard-coded.
        DAILY_CALL_LIMIT: web calls allowed per day while the agent runs on a laptop.
        STT_PROVIDER, TTS_PROVIDER_ENGLISH and TTS_PROVIDER_TAMIL: who does the hearing and
        each voice, a SpeechProvider value.
        TTS_SPEAKER: Asha's English voice on Sarvam, a Bulbul v3 speaker. TTS_SPEAKER_TAMIL:
        her Tamil voice on Sarvam, a Bulbul v4 Flash Tamil persona. Both were picked by ear.
        DEEPGRAM_VOICE_ENGLISH and DEEPGRAM_VOICE_TAMIL: her voices on Deepgram Flux, an
        Indian English and a Tamil one.
    """

    AGENT_NAME = "Asha"
    HOSPITAL_NAME = "City Hospital"
    LANGUAGE = LanguageConstant.TAMIL
    STT_PROVIDER = SpeechProvider.SARVAM
    TTS_PROVIDER_ENGLISH = SpeechProvider.SARVAM
    TTS_PROVIDER_TAMIL = SpeechProvider.SARVAM
    TTS_SPEAKER = "ishita"
    TTS_SPEAKER_TAMIL = "gokul_ta_narration"
    DEEPGRAM_VOICE_ENGLISH = "flux-priya-en"
    DEEPGRAM_VOICE_TAMIL = "flux-kavya-ta"
    DAILY_CALL_LIMIT = 30
