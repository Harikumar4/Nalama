/**
 * Description:
 *   The browser refused the microphone, or has none.
 */
export class MicDeniedError extends Error {
  constructor() {
    super("Microphone access was denied.");
    this.name = "MicDeniedError";
  }
}

/**
 * Description:
 *   The token couldn't be fetched or the room couldn't be joined.
 */
export class ConnectionFailedError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ConnectionFailedError";
  }
}

/**
 * Description:
 *   The token route refused because this visitor, or the page, has started too many calls.
 */
export class TooManyCallsError extends Error {
  constructor() {
    super("Too many calls right now.");
    this.name = "TooManyCallsError";
  }
}
