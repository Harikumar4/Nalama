export class TokenConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set.`);
    this.name = "TokenConfigError";
  }
}

export class TooManyCallsError extends Error {
  constructor() {
    super("Too many calls right now.");
    this.name = "TooManyCallsError";
  }
}

export class BadRequestError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "BadRequestError";
  }
}

export class BadLanguageError extends Error {
  constructor(value: string) {
    super(`Unsupported language: ${value}`);
    this.name = "BadLanguageError";
  }
}
