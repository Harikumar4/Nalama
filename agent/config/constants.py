class LanguageConstant:
    """
    Description:
        Languages Asha can speak, as Sarvam language codes.
        Language is a hospital-wide default. A per-patient override comes later.
    """

    TAMIL = "ta-IN"
    ENGLISH = "en-IN"
    SUPPORTED = (TAMIL, ENGLISH)


class DispatchName:
    """
    Description:
        The name Asha's agent server registers under, which the page's token uses to dispatch
        her into a room. Fixed on purpose and separate from AGENT_NAME, so renaming her never
        breaks dispatch. The same value lives in `dashboard/lib/livekit/constant.ts`.
    """

    VALUE = "nalama"


class SettingDefault:
    """
    Description:
        Values used when the matching variable is missing from `.env`.
        The agent's name and hospital are settings, never hard-coded.
        DAILY_CALL_LIMIT: web calls allowed per day while the agent runs on a laptop.
        TTS_SPEAKER: Asha's English voice, a Bulbul v3 speaker. TTS_SPEAKER_TAMIL: her Tamil
        voice, a Bulbul v4 Flash Tamil persona. Both were picked by ear.
    """

    AGENT_NAME = "Asha"
    HOSPITAL_NAME = "City Hospital"
    LANGUAGE = LanguageConstant.TAMIL
    TTS_SPEAKER = "ishita"
    TTS_SPEAKER_TAMIL = "gokul_ta_narration"
    DAILY_CALL_LIMIT = 30
