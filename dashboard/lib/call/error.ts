export class MicDeniedError extends Error {
  constructor() {
    super("Microphone access was denied.");
    this.name = "MicDeniedError";
  }
}

export class ConnectionFailedError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ConnectionFailedError";
  }
}

export class TooManyCallsError extends Error {
  constructor() {
    super("Too many calls right now.");
    this.name = "TooManyCallsError";
  }
}

export class CallUnavailableError extends Error {
  readonly reason: "answeredElsewhere" | "callEnded";

  constructor(reason: "answeredElsewhere" | "callEnded") {
    super(`The call is not available: ${reason}.`);
    this.name = "CallUnavailableError";
    this.reason = reason;
  }
}
