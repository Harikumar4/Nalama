import {
  InvalidInputError,
  InviteInvalidError,
  LoginFailedError,
  NotAllowedError,
  NotSignedInError,
  UsernameTakenError,
} from "@/lib/auth/error";
import { FormMany } from "@/lib/form/many";
import { DocumentRefusedError } from "@/lib/document/error";
import { InstructionChangeError } from "@/lib/instruction/error";
import { ImportChoiceError, PatientNotFoundError, PatientSaveError } from "@/lib/patient/error";
import { CallChangeError } from "@/lib/schedule/error";
import { TopicJoinError } from "@/lib/topic/error";
import type { FormState } from "@/lib/auth/type";
import { DatabaseError, StorageError } from "@/lib/supabase/error";

export class FormUtil {
  static fail(error: unknown, values?: Record<string, string>): FormState {
    if (error instanceof InvalidInputError) return { error: error.message, field: error.field, values };
    if (error instanceof CallChangeError) return { error: error.message, field: error.field ?? undefined, values };
    if (error instanceof PatientNotFoundError || error instanceof DocumentRefusedError) return { error: error.message, values };
    if (
      error instanceof UsernameTakenError ||
      error instanceof LoginFailedError ||
      error instanceof NotSignedInError ||
      error instanceof NotAllowedError ||
      error instanceof InviteInvalidError ||
      error instanceof StorageError ||
      error instanceof PatientSaveError ||
      error instanceof InstructionChangeError ||
      error instanceof TopicJoinError ||
      error instanceof ImportChoiceError
    ) {
      return { error: error.message, values };
    }
    if (error instanceof DatabaseError) return { error: FormUtil.databaseMessage(error), values };
    throw error;
  }

  static databaseMessage(error: DatabaseError): string {
    if (error.code === "42501") return "You're not allowed to do that.";
    if (error.code === "23505") return "That already exists.";
    if (error.code === "23503") return "That points at something that doesn't exist in your hospital.";
    if (error.code === "23514") return "One of the values isn't allowed.";
    return `The database refused this (code ${error.code}).`;
  }

  static values(form: FormData): Record<string, string> {
    const values: Record<string, string> = {};
    for (const [key, value] of form.entries()) {
      if (typeof value !== "string" || key.toLowerCase().includes("password")) continue;
      values[key] = FormMany.add(values[key], value);
    }
    return values;
  }
}
