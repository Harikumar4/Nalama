from livekit.agents import AgentSession
from livekit.plugins import anthropic, sarvam, silero

from call.constants import CallTiming, Interruption, PipelineModel
from config import LanguageConstant, Settings


class SessionBuilder:
    """
    Description:
        Builds the LiveKit session that runs one call. One turn flows like this:
            Ears: Silero VAD hears speech, a fixed silence timer decides the turn is over,
                  then Sarvam STT turns speech into text.
            Brain: Claude Haiku turns text into a reply.
            Mouth: Sarvam Bulbul turns the reply into speech, a different model per language.
        LiveKit carries the audio between the patient and these stages.
    """

    @staticmethod
    def build(settings: Settings) -> AgentSession:
        """
        Description:
            Creates the session for one call.
            Turn detection is "vad": Silero hears silence, then a fixed timer decides.
            LiveKit's turn-detector model isn't used because it doesn't support Tamil.
            Tools are sent to Claude non-strict. LiveKit marks them strict by default, which
            measured about 0.65 s slower on every reply, tool used or not. The only tool,
            end_call, takes no arguments, so strict mode buys nothing.
            After SILENCE_BEFORE_CHECK_S with neither side speaking, the patient counts as away.

        Args:
            settings: the settings for this call.

        Returns:
            A session ready to start with Asha.
        """
        language = settings.default_language
        stt_mode = (
            PipelineModel.STT_MODE_TAMIL
            if language == LanguageConstant.TAMIL
            else PipelineModel.STT_MODE_OTHER
        )
        return AgentSession(
            vad=silero.VAD.load(),
            turn_handling={
                "turn_detection": "vad",
                "endpointing": {"mode": "fixed", "min_delay": CallTiming.END_OF_TURN_SILENCE_S},
                "interruption": {
                    "mode": Interruption.MODE,
                    "min_duration": Interruption.MIN_DURATION_S,
                    "min_words": Interruption.MIN_WORDS,
                    "resume_false_interruption": Interruption.RESUME_FALSE_INTERRUPTION,
                },
            },
            stt=sarvam.STT(language=language, model=PipelineModel.STT, mode=stt_mode),
            llm=anthropic.LLM(
                model=PipelineModel.LLM,
                effort=PipelineModel.LLM_EFFORT,
                _strict_tool_schema=False,
            ),
            tts=SessionBuilder.tts(settings),
            user_away_timeout=CallTiming.SILENCE_BEFORE_CHECK_S,
        )

    @staticmethod
    def tts(settings: Settings) -> sarvam.TTS:
        """
        Description:
            Picks Asha's voice for the call language: Bulbul v3 for English, Bulbul v4 Flash
            with a Tamil-native persona for Tamil (see PipelineModel).

        Args:
            settings: the settings for this call.

        Returns:
            The text-to-speech stage.
        """
        language = settings.default_language
        if language == LanguageConstant.TAMIL:
            return sarvam.TTS(
                target_language_code=language,
                model=PipelineModel.TTS_TAMIL,
                speaker=settings.tts_speaker_tamil,
                enable_preprocessing=True,
            )
        return sarvam.TTS(
            target_language_code=language,
            model=PipelineModel.TTS_ENGLISH,
            speaker=settings.tts_speaker,
        )
