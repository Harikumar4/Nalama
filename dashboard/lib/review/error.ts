export class ReviewConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set.`);
    this.name = "ReviewConfigError";
  }
}

export class ReviewAnswerError extends Error {
  constructor(reason: string) {
    super(`The review answer can't be used: ${reason}.`);
    this.name = "ReviewAnswerError";
  }
}

export class ReviewModelError extends Error {
  constructor(reason: string) {
    super(`The review model can't be reached: ${reason}.`);
    this.name = "ReviewModelError";
  }
}

export class ReviewReplyError extends Error {
  constructor(what: string) {
    super(`The database gave an unexpected ${what}.`);
    this.name = "ReviewReplyError";
  }
}

export class ReviewBadRequestError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ReviewBadRequestError";
  }
}
