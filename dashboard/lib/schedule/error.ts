export class CallChangeError extends Error {
  readonly field: string | null;

  constructor(message: string, field: string | null = null) {
    super(message);
    this.name = "CallChangeError";
    this.field = field;
  }
}
