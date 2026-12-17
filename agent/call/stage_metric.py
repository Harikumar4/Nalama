from livekit.agents import AgentSession, MetricsCollectedEvent, metrics

from call.constants import CallEvent


class StageMetric:
    """
    Description:
        Logs how long each pipeline stage took after every turn, to show where the time goes.
    """

    @staticmethod
    def attach(session: AgentSession) -> None:
        """
        Description:
            Subscribes the logger to the session's metrics event.
            Registered in decorator form: passing the callback directly makes LiveKit log a
            deprecation warning for this event on every call.

        Args:
            session: the call's LiveKit session.
        """
        session.on(CallEvent.METRICS)(StageMetric.log)

    @staticmethod
    def log(event: MetricsCollectedEvent) -> None:
        """
        Description:
            Logs one stage's timings with LiveKit's standard format.

        Args:
            event: the metrics LiveKit collected for a stage.
        """
        metrics.log_metrics(event.metrics)
