export class TopicJoinError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TopicJoinError";
  }
}
