export class DocumentRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentRefusedError";
  }
}
