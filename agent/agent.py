"""
Nalama voice agent: Asha's follow-up call after surgery.

Run it from this folder:
    uv run python agent.py download-files   once: downloads the Silero VAD model
    uv run python agent.py console          talk through your laptop mic
    uv run python agent.py dev              join web calls from the page as they start

LiveKit's CLI needs the server and its session function at module level, the one allowed
exception to the module-level rule in the coding standards. The session function is registered
under a fixed dispatch name, which the page's token uses to call her.

A call from a patient's own page carries a call id in its job metadata and is run by
`HospitalCall`; every other call is a "Try it" call from the landing page and works as before.

Web calls (not console) default to English, take at most 5 minutes, count against a daily
limit, and send each reply's latency to the page.
"""

from livekit.agents import AgentServer, JobContext, cli

from call import (
    CallCap,
    CallLifetime,
    DailyLimit,
    ReplyLatency,
    SessionBuilder,
    SilenceWatcher,
    StageMetric,
    WebCallUtil,
)
from config import DispatchName, SettingsLoader
from conversation import ConversationLine, NalamaAgent
from hospital_call import HospitalCall, HospitalCallLimit, HospitalCallUtil

SettingsLoader.load_env()
server = AgentServer(shutdown_process_timeout=HospitalCallLimit.SHUTDOWN_S)


@server.rtc_session(agent_name=DispatchName.current())
async def entrypoint(ctx: JobContext) -> None:
    """
    Description:
        Runs one call: builds the session, starts Asha, then says the opening line word for
        word, so the opening never changes. On a web call she first claims one of today's
        calls and, if none is left, says the refusal line instead of the opening.

    Args:
        ctx: the LiveKit job for this call.
    """
    settings = SettingsLoader.load()
    call_id = HospitalCallUtil.call_id(ctx.job.metadata)
    if call_id is not None:
        await HospitalCall(ctx, settings, call_id).run()
        return
    web = not ctx.is_fake_job()
    if web:
        visitor = await ctx.wait_for_participant()
        settings = WebCallUtil.settings_for(settings, visitor)
    allowed = not web or DailyLimit.claim(settings.daily_call_limit)
    session = SessionBuilder.build(settings)
    StageMetric.attach(session)
    lifetime = CallLifetime(session, ctx)
    silence = SilenceWatcher(session, ctx, settings.default_language)
    silence.attach()
    lifetime.watch(silence)
    if web:
        ReplyLatency(session, ctx).attach()
    lifetime.attach()
    await session.start(agent=NalamaAgent(settings), room=ctx.room, record=False)
    if not allowed:
        await DailyLimit.refuse(session, ctx, settings.default_language)
        return
    if web:
        cap = CallCap(session, ctx, settings.default_language)
        cap.start()
        lifetime.watch(cap)
    opening = ConversationLine.OPENING[settings.default_language]
    await session.say(opening.format(agent=settings.agent_name, hospital=settings.hospital_name))


if __name__ == "__main__":
    SettingsLoader.load_env()
    cli.run_app(server)
