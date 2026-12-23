from livekit.agents.llm import MetricsReport


class TimingUtil:
    """
    Description:
        Works out how long one of Asha's replies took, from the metrics LiveKit puts on the
        messages themselves. The wait after the patient stopped and the transcript delay belong
        to the patient's message just before the reply. The model's first word and the voice's
        first sound belong to the reply. A reply that lacks any of them gets no timing.
    """

    @staticmethod
    def millis(seconds: float) -> int:
        """
        Description:
            Turns seconds into whole milliseconds.

        Args:
            seconds: a time in seconds.

        Returns:
            The time in milliseconds.
        """
        return round(seconds * 1000)

    @staticmethod
    def reply(patient: MetricsReport | None, reply: MetricsReport) -> dict[str, int] | None:
        """
        Description:
            Builds the timings of one reply.

        Args:
            patient: the metrics of the patient's message the reply answers, if there is one.
            reply: the metrics of Asha's message.

        Returns:
            Milliseconds by name: end_of_speech, stt, llm_first_word, tts_first_sound and total.
            None when a part is missing.
        """
        if patient is None:
            return None
        names = (
            patient.get("end_of_turn_delay"),
            patient.get("transcription_delay"),
            reply.get("llm_node_ttft"),
            reply.get("tts_node_ttfb"),
        )
        if any(value is None for value in names):
            return None
        end_of_speech, stt, first_word, first_sound = (
            TimingUtil.millis(v) for v in names if v is not None
        )
        return {
            "end_of_speech": end_of_speech,
            "stt": stt,
            "llm_first_word": first_word,
            "tts_first_sound": first_sound,
            "total": end_of_speech + first_word + first_sound,
        }
