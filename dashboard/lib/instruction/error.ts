export class InstructionChangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InstructionChangeError";
  }
}
