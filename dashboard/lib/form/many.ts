export class FormMany {
  static readonly JOIN = ",";

  static add(existing: string | undefined, value: string): string {
    return existing === undefined ? value : `${existing}${FormMany.JOIN}${value}`;
  }

  static split(value: string | undefined): string[] {
    return value ? value.split(FormMany.JOIN) : [];
  }
}
