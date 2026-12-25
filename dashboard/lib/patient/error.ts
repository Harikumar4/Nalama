export class SheetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SheetError";
  }
}

export class PatientNotFoundError extends Error {
  constructor() {
    super("That patient isn't in your hospital.");
    this.name = "PatientNotFoundError";
  }
}

export class PatientSaveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PatientSaveError";
  }
}

export class ImportChoiceError extends Error {
  constructor(names: string[]) {
    super(`Choose what to do with: ${names.join(", ")}.`);
    this.name = "ImportChoiceError";
  }
}

export class PatientListError extends Error {
  constructor() {
    super("The patient list could not be read.");
    this.name = "PatientListError";
  }
}
