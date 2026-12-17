/**
 * Description:
 *   Thrown when a LiveKit variable is missing from the server's environment, so the page can
 *   explain that live calls aren't set up rather than fail silently.
 */
export class TokenConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set.`);
    this.name = "TokenConfigError";
  }
}

/**
 * Description:
 *   Thrown when a visitor, or the page as a whole, has taken too many tokens recently.
 */
export class TooManyCallsError extends Error {
  constructor() {
    super("Too many calls right now.");
    this.name = "TooManyCallsError";
  }
}

/**
 * Description:
 *   Thrown when the request body isn't JSON, or isn't a JSON object.
 */
export class BadRequestError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "BadRequestError";
  }
}

/**
 * Description:
 *   Thrown when the request asks for a language the route doesn't offer.
 */
export class BadLanguageError extends Error {
  constructor(value: string) {
    super(`Unsupported language: ${value}`);
    this.name = "BadLanguageError";
  }
}
