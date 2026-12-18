export class InvalidInputError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = "InvalidInputError";
    this.field = field;
  }
}

export class UsernameTakenError extends Error {
  constructor() {
    super("That username is taken. Try another.");
    this.name = "UsernameTakenError";
  }
}

export class LoginFailedError extends Error {
  constructor() {
    super("Wrong username or password.");
    this.name = "LoginFailedError";
  }
}

export class NotSignedInError extends Error {
  constructor() {
    super("Please sign in.");
    this.name = "NotSignedInError";
  }
}

export class NotAllowedError extends Error {
  constructor(message = "Only the hospital admin can do this.") {
    super(message);
    this.name = "NotAllowedError";
  }
}

export class InviteInvalidError extends Error {
  constructor() {
    super("This link has already been used or has expired. Ask your admin for a new one.");
    this.name = "InviteInvalidError";
  }
}
