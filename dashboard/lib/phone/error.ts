export class PhoneRefusedError extends Error {
  readonly confirm: string | null;

  constructor(message: string, confirm: string | null = null) {
    super(message);
    this.name = "PhoneRefusedError";
    this.confirm = confirm;
  }
}

export class PhoneOffError extends Error {
  constructor() {
    super("Calling is not switched on.");
    this.name = "PhoneOffError";
  }
}

export class PhoneBadRequestError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "PhoneBadRequestError";
  }
}

export class PhoneReplyError extends Error {
  constructor(what: string) {
    super(`The database gave an unexpected ${what}.`);
    this.name = "PhoneReplyError";
  }
}
