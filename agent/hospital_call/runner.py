import asyncio
import logging
from dataclasses import replace
from typing import Any

from livekit import rtc
from livekit.agents import AgentSession, ConversationItemAddedEvent, JobContext, room_io
from livekit.agents.voice.events import CloseEvent, CloseReason

from call import (
    CallCap,
    CallLifetime,
    SessionBuilder,
    SilenceWatcher,
    StageMetric,
)
from config import Settings
from conversation import ConversationLine, NalamaAgent
from hospital_call.constants import (
    CallMetadata,
    EndReason,
    HospitalCallLimit,
    HospitalCallLine,
)
from hospital_call.drop import DropWatcher
from hospital_call.error import CallStoreError
from hospital_call.flag import LiveFlag
from hospital_call.hospital_agent import HospitalAgent
from hospital_call.level import LevelChecker
from hospital_call.recorder import LineRecorder
from hospital_call.red_ending import RedEnding
from hospital_call.review import ReviewRequest
from hospital_call.store import CallStore
from hospital_call.util import HospitalCallUtil

logger = logging.getLogger(__name__)


class HospitalCall:
    """
    Description:
        One call started from the patient's own page. It loads the call from the database, greets
        the patient by name, saves every line as it is said, checks every patient line for
        problems, handles a dropped connection, caps the call at 8 minutes and records why it
        ended. The first reason recorded is the one kept. A call that ends with the fixed
        emergency lines is recorded as finished, because Asha said her closing and hung up, and
        the red level saved with the problem says why.
    """

    def __init__(self, ctx: JobContext, settings: Settings, call_id: str) -> None:
        """
        Description:
            Prepares one call. Call run to take it.

        Args:
            ctx: the LiveKit job for this call.
            settings: the hospital-wide settings.
            call_id: the call's id from the job metadata.
        """
        self.ctx = ctx
        self.settings = settings
        self.call_id = call_id
        self.store: CallStore | None = None
        self.recorder: LineRecorder | None = None
        self.review: ReviewRequest | None = None
        self.reason: str | None = None
        self.last_question = ""
        self.session: AgentSession | None = None
        self.silence: SilenceWatcher | None = None
        self.drop: DropWatcher | None = None
        self.cap: CallCap | None = None
        self.flag: LiveFlag | None = None
        self.checker: LevelChecker | None = None
        self.agent: HospitalAgent | None = None
        self.red_ending: RedEnding | None = None
        self.patient_identity = ""

    def end_as(self, reason: str) -> None:
        """
        Description:
            Remembers why the call ended, unless a reason is already known.

        Args:
            reason: one of the EndReason values.
        """
        if self.reason is None:
            self.reason = reason

    async def run(self) -> None:
        """
        Description:
            Takes the call from the first moment to the opening line. Everything after the
            opening runs on events.
        """
        patient = await self.ctx.wait_for_participant()
        details = await self.load()
        if details is None:
            await self.fail(self.settings)
            return
        language = HospitalCallUtil.language_code(details.get("language"))
        settings = replace(
            self.settings,
            default_language=language,
            hospital_name=details.get("hospital_name") or self.settings.hospital_name,
            patient_name=HospitalCallUtil.clean_name(details.get("patient_name") or ""),
            hospital_call=True,
            questions=HospitalCallUtil.questions(details.get("questions")),
        )
        self.settings = settings
        session = SessionBuilder.build(settings)
        self.session = session
        StageMetric.attach(session)
        assert self.store is not None
        self.recorder = LineRecorder(self.call_id, self.store, int(details.get("lines") or 0) + 1)
        self.recorder.start()
        self.flag = LiveFlag(
            self.call_id,
            self.store,
            self.checker or LevelChecker.from_env(),
            self.recorder,
            self.on_red,
        )
        self.recorder.listener = self.flag.on_line
        self.red_ending = RedEnding(session, self.ctx, language, on_end=self.on_red_end)
        self.agent = HospitalAgent(settings, self.flag, self.on_red_answer)
        self.patient_identity = patient.identity
        session.on("conversation_item_added", self.recorder.on_item)
        session.on("conversation_item_added", self.remember_question)
        lifetime = CallLifetime(session, self.ctx)
        self.silence = SilenceWatcher(
            session, self.ctx, language, on_end=self.on_silent, before_end=self.flag.hold
        )
        self.silence.attach()
        lifetime.watch(self.silence)
        lifetime.watch(self.flag)
        lifetime.watch(self.red_ending)
        lifetime.watch(self.agent)
        session.on("close", self.on_close)
        lifetime.attach()
        self.ctx.add_shutdown_callback(self.finish)
        await session.start(
            agent=self.agent,
            room=self.ctx.room,
            record=False,
            room_options=room_io.RoomOptions(
                participant_identity=patient.identity, close_on_disconnect=False
            ),
        )
        self.drop = DropWatcher(
            self.ctx.room,
            patient.identity,
            self.silence,
            self.still_going,
            self.on_back,
            self.on_gone,
        )
        self.drop.attach()
        lifetime.watch(self.drop)
        self.ctx.room.on("participant_disconnected", self.on_patient_left)
        self.agent.start_wrap_up()
        cap = CallCap(
            session,
            self.ctx,
            language,
            max_s=HospitalCallLimit.MAX_CALL_S,
            on_end=self.on_time_limit,
            before_end=self.flag.hold,
        )
        self.cap = cap
        cap.start()
        lifetime.watch(cap)
        opening = ConversationLine.HOSPITAL_OPENING[language].format(
            patient=settings.patient_name or "",
            agent=settings.agent_name,
            hospital=settings.hospital_name,
        )
        await session.say(opening.replace("  ", " ").replace(" ,", ","))

    async def load(self) -> dict[str, Any] | None:
        """
        Description:
            Loads the call within LOAD_TIMEOUT_S.

        Returns:
            The call's details, or None when it could not be loaded in time or is not going on.
        """
        try:
            self.store = self.store or CallStore.from_env()
            return await asyncio.wait_for(
                self.store.load(self.call_id), HospitalCallLimit.LOAD_TIMEOUT_S
            )
        except (CallStoreError, TimeoutError):
            logger.exception("[HospitalCall.load] call not loaded | call=%s", self.call_id)
            return None

    async def still_going(self) -> bool | None:
        """
        Description:
            Asks the database whether the call is still going on.

        Returns:
            True or False, or None when the database can't be reached.
        """
        if self.store is None:
            return None
        try:
            return await self.store.still_going(self.call_id)
        except CallStoreError:
            logger.exception("[HospitalCall.still_going] not asked | call=%s", self.call_id)
            return None

    async def fail(self, settings: Settings) -> None:
        """
        Description:
            Says the fixed apology and goodbye, hangs up, and tries to record the call as failed.

        Args:
            settings: the hospital-wide settings, which give the language to speak.
        """
        language = settings.default_language
        session = SessionBuilder.build(settings)
        await session.start(
            agent=NalamaAgent(settings),
            room=self.ctx.room,
            record=False,
        )
        await session.say(HospitalCallLine.APOLOGY[language], allow_interruptions=False)
        await session.say(HospitalCallLine.FAILED[language], allow_interruptions=False)
        self.reason = EndReason.ERROR
        await self.ctx.delete_room()
        await self.record_error()
        self.ctx.shutdown(reason="call could not be loaded")

    async def record_error(self) -> None:
        """
        Description:
            Records a call that could not be loaded as failed, when the database can be reached,
            and closes the connection.
        """
        if self.store is None:
            return
        try:
            await self.store.end(self.call_id, EndReason.ERROR)
        except CallStoreError:
            logger.exception("[HospitalCall.record_error] not recorded | call=%s", self.call_id)
        await self.store.close()

    def remember_question(self, event: ConversationItemAddedEvent) -> None:
        """
        Description:
            Keeps Asha's latest line, so she can repeat her question after a dropped connection.

        Args:
            event: LiveKit's event for a new item in the conversation.
        """
        if getattr(event.item, "role", None) == "assistant":
            text = (getattr(event.item, "text_content", None) or "").strip()
            if text:
                self.last_question = text

    def on_silent(self) -> None:
        """
        Description:
            Notes that the call is ending because the patient stayed silent.
        """
        self.end_as(EndReason.SILENT)

    def on_time_limit(self) -> None:
        """
        Description:
            Notes that the call is ending at the 8-minute cap.
        """
        self.end_as(EndReason.TIME_LIMIT)

    def on_red(self) -> None:
        """
        Description:
            Starts the fixed ending the moment a red problem is found. The silence check, the
            time cap and the wrap-up clock are stopped first, so none of them talks over it or
            hangs up in the middle of it.
        """
        if self.silence is not None:
            self.silence.pause()
        if self.cap is not None:
            self.cap.cancel()
        if self.agent is not None:
            self.agent.cancel()
        if self.red_ending is not None:
            self.red_ending.start()

    def on_red_answer(self, text: str) -> None:
        """
        Description:
            Saves what the patient says during the fixed ending, which LiveKit leaves out of the
            conversation because no reply is made, and lets the ending move on.

        Args:
            text: what the patient said.
        """
        if self.recorder is not None:
            self.recorder.add(CallMetadata.SPEAKER_PATIENT, text)
        if self.red_ending is not None:
            self.red_ending.on_answer()

    def on_red_end(self) -> None:
        """
        Description:
            Notes that Asha said the fixed closing and is hanging up.
        """
        self.end_as(EndReason.FINISHED)

    def on_patient_left(self, participant: rtc.RemoteParticipant) -> None:
        """
        Description:
            Stops the fixed ending when the patient leaves in the middle of it, so that the call
            ends the way any call does when the patient hangs up or drops.

        Args:
            participant: the participant who left.
        """
        ending = self.red_ending
        if participant.identity != self.patient_identity or ending is None or not ending.active:
            return
        ending.cancel()
        if self.session is not None:
            try:
                self.session.interrupt(force=True)
            except RuntimeError:
                logger.exception("[HospitalCall.on_patient_left] session closed first")

    def on_close(self, event: CloseEvent) -> None:
        """
        Description:
            Notes how the session closed, when nothing more specific was recorded first. Asha
            hanging up after a goodbye (the end call tool) closes with USER_INITIATED, and counts as
            finished. A patient leaving is handled by the drop watcher, and a job shutdown says
            nothing about why the call ended.

        Args:
            event: LiveKit's close event.
        """
        if event.reason in (CloseReason.TASK_COMPLETED, CloseReason.USER_INITIATED):
            self.end_as(EndReason.FINISHED)
        elif event.reason is CloseReason.ERROR:
            self.end_as(EndReason.ERROR)

    async def on_back(self) -> None:
        """
        Description:
            Welcomes the patient back after a dropped connection: a fixed apology, then the last
            question again. A patient who dropped during the fixed emergency ending hears that
            ending again from the top, and nothing else.
        """
        assert self.session is not None
        if self.red_ending is not None and self.red_ending.active:
            if self.silence is not None:
                self.silence.pause()
            self.red_ending.start()
            return
        question = self.last_question
        await self.session.say(HospitalCallLine.CUT_OFF[self.settings.default_language])
        if question:
            await self.session.say(question)

    async def on_gone(self, on_purpose: bool) -> None:
        """
        Description:
            Ends the call because the patient left, or did not come back in time.

        Args:
            on_purpose: True when the patient pressed End call or closed the page.
        """
        self.end_as(EndReason.PATIENT_HUNG_UP if on_purpose else EndReason.DROPPED)
        await self.ctx.delete_room()
        self.ctx.shutdown(reason=self.reason or EndReason.DROPPED)

    async def finish(self, reason: str) -> None:
        """
        Description:
            Runs when the job shuts down: waits a few seconds for unsaved lines and for problems
            being saved, records the end reason, closes the database connection and asks the
            website to review the call. A call whose reason is not known is recorded as an
            error, never as finished. The review is asked for even when the end could not be
            recorded or the patient had already ended the call, because the lines may be saved
            all the same, and the website decides whether there is anything to read.

        Args:
            reason: why the job is shutting down, as LiveKit gives it.
        """
        logger.info("[HospitalCall.finish] shutting down | call=%s why=%s", self.call_id, reason)
        if self.recorder is not None:
            await self.recorder.flush()
        if self.flag is not None:
            await self.flag.flush()
        if self.store is None:
            return
        try:
            await self.store.end(self.call_id, self.reason or EndReason.ERROR)
        except CallStoreError:
            logger.exception("[HospitalCall.finish] end not recorded | call=%s", self.call_id)
        await self.store.close()
        review = self.review or ReviewRequest.from_env()
        if review is not None:
            await review.start(self.call_id)
