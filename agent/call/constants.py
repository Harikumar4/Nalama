class CallTiming:
    """
    Description:
        Timings that shape how a call feels.

        END_OF_TURN_SILENCE_S: how long the patient must be silent before Asha treats the turn
        as finished. Long on purpose: patients recovering from surgery
        pause mid-sentence, often right before the important word. Same for Tamil and English.

        SILENCE_BEFORE_CHECK_S: if the patient says nothing for this long, Asha checks whether
        they are still there. If they stay silent for another stretch this long, she says
        goodbye and hangs up.
    """

    END_OF_TURN_SILENCE_S = 1.0
    SILENCE_BEFORE_CHECK_S = 15.0


class PipelineModel:
    """
    Description:
        The models in Asha's voice pipeline.

        STT: Sarvam saaras:v4. In Tamil it runs in codemix mode, which understands Tamil
        mixed with English.
        LLM: Claude Haiku 5.5. It thinks before answering by default, which
        added 2-3 s on some turns. Low effort keeps short conversational replies fast.
        TTS: Sarvam Bulbul, a different model per language. English uses Bulbul v3. Tamil
        uses Bulbul v4 Flash, the only model with Tamil-native voices: in a listening
        test every v3 voice read Tamil with Hindi phonetics. v4 Flash reads all-Tamil script
        best, so Asha writes Tamil with no English letters, and preprocessing is on so numbers
        and dates are read naturally.
    """

    STT = "saaras:v4"
    STT_MODE_TAMIL = "codemix"
    STT_MODE_OTHER = "transcribe"
    LLM = "claude-haiku-5-5"
    LLM_EFFORT = "low"
    TTS_ENGLISH = "bulbul:v3"
    TTS_TAMIL = "bulbul:v4-flash"


class Interruption:
    """
    Description:
        Barge-in settings: only real words stop Asha. Noise, coughs,
        breathing and faint echo of her own voice no longer cut her off mid-sentence.
        Cost: Sarvam sends text only once the patient pauses, so a real interruption stops
        her about 0.7 s after the patient's phrase ends, not the moment they start.
        If no reply follows within 2 s, she resumes.
    """

    MODE = "vad"
    MIN_DURATION_S = 0.5
    MIN_WORDS = 1
    RESUME_FALSE_INTERRUPTION = True


class CallEvent:
    """
    Description:
        Names of the LiveKit session events Asha listens to, and the values she checks.
    """

    METRICS = "metrics_collected"
    USER_STATE = "user_state_changed"
    USER_TRANSCRIBED = "user_input_transcribed"
    USER_AWAY = "away"
    SILENT_REASON = "patient silent"
    TIME_UP_REASON = "call cap reached"
    LIMIT_REASON = "daily call limit reached"


class CallLimit:
    """
    Description:
        Limits on web calls while the agent runs on a laptop.

        MAX_CALL_S: the hard cap per call. The page shows the same 5-minute clock.
        GOODBYE_LEAD_S: Asha starts her goodbye this long before the cap, so the call ends by
        the cap rather than mid-sentence.
        COUNTER_FILE: the gitignored file in `agent/` that counts today's web calls.
    """

    MAX_CALL_S = 300
    GOODBYE_LEAD_S = 12
    COUNTER_FILE = "call_count.json"
    DATE_KEY = "date"
    COUNT_KEY = "count"


class WebEvent:
    """
    Description:
        Messages Asha sends to the page over a LiveKit data channel, as JSON with a `type`.

        TOPIC: the data topic the page listens on.
        LATENCY: one reply's timings in seconds, `heard`, `thought` and `spoke`.
        TIME_UP: the 5-minute cap was reached. LIMIT_REACHED: today's calls are used up.
        LANGUAGE_ATTRIBUTE: the participant attribute the page's token sets to pick the
        call language.
    """

    TOPIC = "nalama.event"
    TYPE_KEY = "type"
    LATENCY = "latency"
    TIME_UP = "time_up"
    LIMIT_REACHED = "limit_reached"
    LANGUAGE_ATTRIBUTE = "nalama.language"
