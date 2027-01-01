export class PlanConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set.`);
    this.name = "PlanConfigError";
  }
}

export class PlanAnswerError extends Error {
  constructor(reason: string) {
    super(`The plan answer can't be used: ${reason}.`);
    this.name = "PlanAnswerError";
  }
}

export class PlanModelError extends Error {
  constructor(reason: string) {
    super(`The plan model can't be reached: ${reason}.`);
    this.name = "PlanModelError";
  }
}

export class PlanReplyError extends Error {
  constructor(what: string) {
    super(`The database gave an unexpected ${what}.`);
    this.name = "PlanReplyError";
  }
}

export class PlanChangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanChangeError";
  }
}
