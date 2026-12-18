export class SupabaseConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set.`);
    this.name = "SupabaseConfigError";
  }
}

export class DatabaseError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DatabaseError";
    this.code = code;
  }
}

export class AuthProviderError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "AuthProviderError";
    this.code = code;
  }
}

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageError";
  }
}
