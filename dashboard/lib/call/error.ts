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
