export class InstructionConstant {
  static readonly MAX_LENGTH = 300;
  static readonly SCOPES = ["next_call", "every_call"] as const;
  static readonly TITLE: Record<"next_call" | "every_call", string> = { next_call: "Ask at the next call", every_call: "Ask at every call" };
  static readonly HELP: Record<"next_call" | "every_call", string> = {
    next_call: "Asha asks about this once, on the next call. After that call it moves to Used before.",
    every_call: "Asha asks about this on every call until you remove it.",
  };
  static readonly MESSAGE = {
    gone: "That note was already removed, or a call has used it. Reload the page to see the latest.",
    blocked: "You can change notes only for patients who are attached to you.",
    unknown: "That note could not be found. Reload the page to see the latest.",
  };
}
