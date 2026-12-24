from config import LanguageConstant


class HospitalCallLimit:
    """
    Description:
        Limits and waits for a call started from the patient's own page.

        MAX_CALL_S: the hard cap, 10 minutes. The goodbye starts GOODBYE_LEAD_S earlier.
        LOAD_TIMEOUT_S: how long loading the call from the database may take.
        DROP_WAIT_S: how long Asha waits for a patient whose connection dropped.
        SAVE_ATTEMPTS and SAVE_RETRY_S: how often one transcript line is tried, and the wait
        before the first retry, which doubles each time.
        FLUSH_WAIT_S: how long the end of a call waits for unsaved lines.
        REQUEST_TIMEOUT_S: one request to the database.
        NAME_MAX: the longest patient name that is spoken and given to the model.
        REVIEW_ATTEMPTS, REVIEW_ATTEMPT_S and REVIEW_RETRY_S: how often the review request is
        tried, how long one try may take, and the wait before the second.
        REVIEW_TIMEOUT_S: the whole review request, every try included.
        SHUTDOWN_S: how long a job may take to shut down before it is killed. The default of 10
        seconds is less than FLUSH_WAIT_S, REQUEST_TIMEOUT_S and REVIEW_TIMEOUT_S together.
    """

    MAX_CALL_S = 600
    GOODBYE_LEAD_S = 12
    LOAD_TIMEOUT_S = 5
    DROP_WAIT_S = 30
    SAVE_ATTEMPTS = 4
    SAVE_RETRY_S = 0.5
    FLUSH_WAIT_S = 4
    REQUEST_TIMEOUT_S = 8
    NAME_MAX = 40
    REVIEW_ATTEMPTS = 2
    REVIEW_ATTEMPT_S = 4.5
    REVIEW_RETRY_S = 0.5
    REVIEW_TIMEOUT_S = 10
    SHUTDOWN_S = 30


class EndReason:
    """
    Description:
        Why a call ended, as the database stores it.
    """

    PATIENT_HUNG_UP = "patient_hung_up"
    FINISHED = "finished"
    SILENT = "silent"
    TIME_LIMIT = "time_limit"
    DROPPED = "dropped"
    ERROR = "error"


class StoreSetting:
    """
    Description:
        Where the agent reads its database address and key, and the database functions it calls.
    """

    ENV_URL = "SUPABASE_URL"
    ENV_KEY = "SUPABASE_SECRET_KEY"
    RPC_PATH = "/rest/v1/rpc/"
    LOAD = "agent_load_call"
    STATE = "agent_call_state"
    SAVE_LINE = "agent_save_line"
    SAVE_TIMING = "agent_save_timing"
    END = "agent_end_call"


class ReviewSetting:
    """
    Description:
        Where the agent reads the website's address and the shared secret, and the request that
        starts a call's review.
    """

    ENV_URL = "DASHBOARD_URL"
    ENV_SECRET = "REVIEW_SECRET"
    PATH = "/api/review"
    CALL_ID_KEY = "callId"


class CallMetadata:
    """
    Description:
        The job metadata a call from the patient's page carries, and the participant fields the
        agent reads.
    """

    CALL_ID_KEY = "call_id"
    SPEAKER_ASHA = "asha"
    SPEAKER_PATIENT = "patient"
    ROLE_ASHA = "assistant"
    ROLE_PATIENT = "user"


class HospitalCallLine:
    """
    Description:
        Fixed lines for a call from the patient's page, in both languages.

        APOLOGY and FAILED: said when the call can't be loaded in time. FAILED is the last line
        before she hangs up.
        CUT_OFF: said when the patient returns after a dropped connection, before she repeats her
        last question.
    """

    APOLOGY = {
        LanguageConstant.TAMIL: "மன்னிக்கணும், இப்போ ஒரு சின்ன பிரச்சனை.",
        LanguageConstant.ENGLISH: "I'm sorry, something went wrong on our side.",
    }
    FAILED = {
        LanguageConstant.TAMIL: "கொஞ்ச நேரம் கழிச்சு மறுபடியும் கூப்பிடுறோம். வணக்கம்.",
        LanguageConstant.ENGLISH: "We will try to call you again soon. Goodbye.",
    }
    CUT_OFF = {
        LanguageConstant.TAMIL: "மன்னிக்கணும், கால் கட் ஆயிடுச்சு.",
        LanguageConstant.ENGLISH: "Sorry, we got cut off.",
    }
