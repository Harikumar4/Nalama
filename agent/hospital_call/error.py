class CallStoreError(Exception):
    """
    Description:
        The database could not be reached, refused a request, or gave an answer the agent does
        not understand.
    """


class ReviewRequestError(Exception):
    """
    Description:
        The website could not be reached to start a call's review.
    """
