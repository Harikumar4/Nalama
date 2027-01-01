export class EmbedConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set.`);
    this.name = "EmbedConfigError";
  }
}

export class EmbedError extends Error {
  constructor(
    reason: string,
    readonly retry: boolean,
  ) {
    super(`The search model can't be used: ${reason}.`);
    this.name = "EmbedError";
  }
}

export class GuideReadError extends Error {
  constructor(reason: string) {
    super(`The file can't be read for search: ${reason}.`);
    this.name = "GuideReadError";
  }
}

export class GuideReplyError extends Error {
  constructor(what: string) {
    super(`The database gave an unexpected ${what}.`);
    this.name = "GuideReplyError";
  }
}
