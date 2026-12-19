import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/lib/auth/error";
import { PatientForm } from "@/lib/patient/form";

const now = new Date("2026-12-19T06:00:00Z");

const filled = (changes: Record<string, string> = {}): FormData => {
  const form = new FormData();
  const base: Record<string, string> = { fullName: "Asha Test", phone: "98765 43210", surgeryName: "TKR", dischargeDate: "2026-12-10" };
  for (const [key, value] of Object.entries({ ...base, ...changes })) form.set(key, value);
  return form;
};

const refusal = (changes: Record<string, string>): InvalidInputError | null => {
  try {
    PatientForm.read(filled(changes), now);
    return null;
  } catch (error) {
    if (error instanceof InvalidInputError) return error;
    throw error;
  }
};

describe("the add and edit form", () => {
  it("accepts an Indian mobile written with spaces or a country code", () => {
    expect(PatientForm.read(filled(), now).draft.phone).toBe("9876543210");
    expect(PatientForm.read(filled({ phone: "+91 98765-43210" }), now).draft.phone).toBe("9876543210");
  });

  it("refuses a wrong phone number and says why", () => {
    expect(refusal({ phone: "987654321" })).toMatchObject({ field: "phone", message: expect.stringMatching(/too few digits/) });
    expect(refusal({ phone: "98765432101" })?.field).toBe("phone");
    expect(refusal({ phone: "98765abc10" })?.message).toMatch(/letters/);
    expect(refusal({ phone: "+1 415 555 2671" })?.field).toBe("phone");
    expect(refusal({ phone: "9.00001E+09" })?.field).toBe("phone");
    expect(refusal({ phone: "9876543210 / 9876543211" })).toMatchObject({ field: "phone", message: "Use one mobile number only." });
    expect(refusal({ phone: "12345 / 9876543210" })).toMatchObject({ field: "phone", message: "Use one mobile number only." });
    expect(refusal({ phone: "9.87654E+09" })?.message).toMatch(/Excel shortened.*Number or Text/);
  });

  it("refuses a name with no letters", () => {
    expect(refusal({ fullName: "?????" })?.field).toBe("fullName");
    expect(refusal({ fullName: "12345" })?.field).toBe("fullName");
    expect(refusal({ fullName: "லக்ஷ்மி" })).toBeNull();
  });

  it("accepts a discharge date with a time, and refuses one more than 60 days ahead", () => {
    expect(PatientForm.read(filled({ dischargeDate: "11/12/2026 14:30" }), now).draft.dischargeDate).toBe("2026-12-11");
    expect(refusal({ dischargeDate: "2027-02-17" })).toBeNull();
    expect(refusal({ dischargeDate: "2027-02-18" })).toMatchObject({ field: "dischargeDate", message: expect.stringMatching(/60 days/) });
    expect(refusal({ surgeryDate: "2030-01-01" })).toBeNull();
  });
});
