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


class LiveCheckError(Exception):
    """
    Description:
        A check of the patient's line could not be made, or its answer could not be used.
    """
