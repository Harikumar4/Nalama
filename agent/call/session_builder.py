from livekit.agents import AgentSession, stt, tts
from livekit.agents.voice.transcription.text_transforms import TextTransforms, replace
from livekit.plugins import anthropic, deepgram, sarvam, silero

from call.constants import CallTiming, Interruption, PipelineModel, SpokenNumber
from config import LanguageConstant, Settings, SpeechProvider


class SessionBuilder:
    """
    Description:
        Builds the LiveKit session that runs one call. One turn flows like this:
            Ears: Silero VAD hears speech, a fixed silence timer decides the turn is over,
                  then Sarvam or Deepgram turns speech into text.
            Brain: Claude Haiku turns text into a reply.
            Mouth: Sarvam or Deepgram turns the reply into speech, a voice per language.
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
            stt=SessionBuilder.stt(settings),
            llm=anthropic.LLM(
                model=PipelineModel.LLM,
                effort=PipelineModel.LLM_EFFORT,
                _strict_tool_schema=False,
            ),
            tts=SessionBuilder.tts(settings),
            tts_text_transforms=SessionBuilder.spoken_text(settings),
            user_away_timeout=CallTiming.SILENCE_BEFORE_CHECK_S,
        )

    @staticmethod
    def stt(settings: Settings) -> stt.STT:
        """
        Description:
            Picks who hears the patient, Sarvam or Deepgram (see PipelineModel).
            Deepgram is told not to train its models on patients' audio.

        Args:
            settings: the settings for this call.

        Returns:
            The speech-to-text stage.
        """
        language = settings.default_language
        tamil = language == LanguageConstant.TAMIL
        if settings.stt_provider == SpeechProvider.DEEPGRAM:
            return deepgram.STT(
                model=PipelineModel.STT_DEEPGRAM,
                language=PipelineModel.STT_DEEPGRAM_TAMIL if tamil else language,
                mip_opt_out=True,
            )
        return sarvam.STT(
            language=language,
            model=PipelineModel.STT,
            mode=PipelineModel.STT_MODE_TAMIL if tamil else PipelineModel.STT_MODE_OTHER,
        )

    @staticmethod
    def tts_provider(settings: Settings) -> str:
        """
        Description:
            Tells who speaks on this call.

        Args:
            settings: the settings for this call.

        Returns:
            The SpeechProvider value set for the call language.
        """
        if settings.default_language == LanguageConstant.TAMIL:
            return settings.tts_provider_tamil
        return settings.tts_provider_english

    @staticmethod
    def spoken_text(settings: Settings) -> list[TextTransforms]:
        """
        Description:
            Lists the changes made to Asha's text just before it is spoken: LiveKit's usual
            two, and on Deepgram the emergency numbers (see SpokenNumber).

        Args:
            settings: the settings for this call.

        Returns:
            The text transforms, in the order they run.
        """
        transforms: list[TextTransforms] = ["filter_markdown", "filter_emoji"]
        if SessionBuilder.tts_provider(settings) == SpeechProvider.DEEPGRAM:
            tamil = settings.default_language == LanguageConstant.TAMIL
            numbers = SpokenNumber.TAMIL if tamil else SpokenNumber.ENGLISH
            transforms.append(replace(numbers))
        return transforms

    @staticmethod
    def tts(settings: Settings) -> tts.TTS:
        """
        Description:
            Picks Asha's voice for the call language and its provider. On Sarvam: Bulbul v3 for
            English, Bulbul v4 Flash with a Tamil-native persona for Tamil (see PipelineModel).
            On Deepgram: a Flux voice for each language.

        Args:
            settings: the settings for this call.

        Returns:
            The text-to-speech stage.
        """
        language = settings.default_language
        tamil = language == LanguageConstant.TAMIL
        if SessionBuilder.tts_provider(settings) == SpeechProvider.DEEPGRAM:
            return deepgram.TTSv2(
                model=settings.deepgram_voice_tamil if tamil else settings.deepgram_voice_english,
                mip_opt_out=True,
            )
        if tamil:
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
