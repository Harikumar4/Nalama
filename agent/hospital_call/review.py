import asyncio
import logging
import os

import aiohttp

from hospital_call.constants import HospitalCallLimit, ReviewSetting
from hospital_call.error import ReviewRequestError

logger = logging.getLogger(__name__)


class ReviewRequest:
    """
    Description:
        Asks the website to read a call that has ended. The website answers at once and does
        the reading afterwards, so this only has to hand over the call's id. It never raises:
        a review that could not be started is logged, and staff can start it from the page.
    """

    def __init__(self, url: str, secret: str) -> None:
        """
        Description:
            Prepares the request.

        Args:
            url: the website's address.
            secret: the secret the website expects.
        """
        self.url = url.rstrip("/")
        self.secret = secret

    @staticmethod
    def from_env() -> "ReviewRequest | None":
        """
        Description:
            Builds the request from DASHBOARD_URL and REVIEW_SECRET, and logs when either is
            missing.

        Returns:
            The request, or None when either setting is missing.
        """
        url = os.getenv(ReviewSetting.ENV_URL, "").strip()
        secret = os.getenv(ReviewSetting.ENV_SECRET, "").strip()
        if not url or not secret:
            logger.warning(
                "[ReviewRequest.from_env] reviews are off | %s or %s is not set",
                ReviewSetting.ENV_URL,
                ReviewSetting.ENV_SECRET,
            )
            return None
        return ReviewRequest(url, secret)

    async def post(self, call_id: str) -> int:
        """
        Description:
            Sends the request once, within REVIEW_ATTEMPT_S. A redirect is not followed, so the
            secret only ever goes to the address that was set.

        Args:
            call_id: the call's id.

        Returns:
            The status the website answered with.

        Raises:
            ReviewRequestError: the website could not be reached or did not answer in time.
        """
        timeout = aiohttp.ClientTimeout(total=HospitalCallLimit.REVIEW_ATTEMPT_S)
        try:
            async with (
                aiohttp.ClientSession(timeout=timeout) as http,
                http.post(
                    f"{self.url}{ReviewSetting.PATH}",
                    json={ReviewSetting.CALL_ID_KEY: call_id},
                    headers={"Authorization": f"Bearer {self.secret}"},
                    allow_redirects=False,
                ) as reply,
            ):
                return reply.status
        except (TimeoutError, aiohttp.ClientError):
            raise ReviewRequestError("The website could not be reached.") from None

    async def start(self, call_id: str) -> bool:
        """
        Description:
            Starts the review, trying REVIEW_ATTEMPTS times within REVIEW_TIMEOUT_S in all. Only
            a connection problem, a timeout or a 5xx answer is tried again. Any other answer
            would be the same the second time.

        Args:
            call_id: the call's id.

        Returns:
            True when the website accepted the request.
        """
        try:
            async with asyncio.timeout(HospitalCallLimit.REVIEW_TIMEOUT_S):
                for attempt in range(1, HospitalCallLimit.REVIEW_ATTEMPTS + 1):
                    try:
                        status: int | None = await self.post(call_id)
                    except ReviewRequestError:
                        status = None
                    if status is not None and status < 300:
                        logger.info("[ReviewRequest.start] started | call=%s", call_id)
                        return True
                    logger.warning(
                        "[ReviewRequest.start] not started | call=%s attempt=%s status=%s",
                        call_id,
                        attempt,
                        status,
                    )
                    if status is not None and status < 500:
                        return False
                    if attempt < HospitalCallLimit.REVIEW_ATTEMPTS:
                        await asyncio.sleep(HospitalCallLimit.REVIEW_RETRY_S)
        except TimeoutError:
            logger.warning("[ReviewRequest.start] out of time | call=%s", call_id)
        return False
