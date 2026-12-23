import { describe, expect, it } from "vitest";
import { HeadingUtil } from "@/lib/patient/heading";
import { PatientUtil } from "@/lib/patient/util";

describe("reading dates the way Indian sheets write them", () => {
  it("takes the day first with slashes, dashes and dots", () => {
    expect(PatientUtil.parseDate("05/11/2026")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("5-11-26")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("05.11.2026")).toBe("2026-11-05");
  });

  it("reads month names, ISO text and Excel serial numbers", () => {
    expect(PatientUtil.parseDate("5 Nov 2026")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("5th November, 2026")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("Nov 5, 2026")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("2026-11-05T00:00:00.000Z")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("46331")).toBe("2026-11-05");
  });

  it("reads a date followed by a time", () => {
    expect(PatientUtil.parseDate("11/12/2026 14:30")).toBe("2026-12-11");
    expect(PatientUtil.parseDate("11-12-2026 2:30 PM")).toBe("2026-12-11");
    expect(PatientUtil.parseDate("11.12.26 09:05:10")).toBe("2026-12-11");
    expect(PatientUtil.parseDate("5 Nov 2026 14:30")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("Nov 5, 2026 14:30")).toBe("2026-11-05");
    expect(PatientUtil.parseDate("2026-12-11 14:30:00")).toBe("2026-12-11");
    expect(PatientUtil.parseDate("46372.6041")).toBe("2026-12-16");
    expect(PatientUtil.parseDate("31/02/2026 14:30")).toBeNull();
    expect(PatientUtil.parseDate("14:30")).toBeNull();
  });

  it("counts the days from today in India", () => {
    const now = new Date("2026-12-19T20:00:00Z");
    expect(PatientUtil.daysAhead("2026-12-20", now)).toBe(0);
    expect(PatientUtil.daysAhead("2026-12-21", now)).toBe(1);
    expect(PatientUtil.daysAhead("2026-12-19", now)).toBe(-1);
    expect(PatientUtil.daysAhead("2027-02-18", new Date("2026-12-20T05:00:00Z"))).toBe(60);
  });

  it("refuses dates that don't exist", () => {
    expect(PatientUtil.parseDate("31/02/2026")).toBeNull();
    expect(PatientUtil.parseDate("soon")).toBeNull();
    expect(PatientUtil.parseDate("")).toBeNull();
  });
});

describe("phone numbers", () => {
  it("drops the country code, a leading zero and number formatting", () => {
    expect(PatientUtil.normalizePhone("+91 98765-43210")).toBe("9876543210");
    expect(PatientUtil.normalizePhone("09876543210")).toBe("9876543210");
    expect(PatientUtil.normalizePhone("919876543210")).toBe("9876543210");
    expect(PatientUtil.normalizePhone("0091 98765 43210")).toBe("9876543210");
    expect(PatientUtil.normalizePhone("(98765) 43210")).toBe("9876543210");
    expect(PatientUtil.normalizePhone("9876543210.0")).toBe("9876543210");
  });

  it("accepts a mobile starting with each of 6, 7, 8 and 9", () => {
    for (const first of ["6", "7", "8", "9"]) expect(PatientUtil.normalizePhone(`${first}123456789`)).toBe(`${first}123456789`);
  });

  it("refuses nine or eleven digits, landlines and foreign numbers", () => {
    expect(PatientUtil.normalizePhone("987654321")).toBeNull();
    expect(PatientUtil.normalizePhone("98765432101")).toBeNull();
    expect(PatientUtil.normalizePhone("5876543210")).toBeNull();
    expect(PatientUtil.normalizePhone("04421234567")).toBeNull();
    expect(PatientUtil.normalizePhone("+1 415 555 2671")).toBeNull();
    expect(PatientUtil.normalizePhone("+44 7911 123456")).toBeNull();
    expect(PatientUtil.normalizePhone("12345")).toBeNull();
  });

  it("refuses letters anywhere in the number", () => {
    expect(PatientUtil.normalizePhone("call later")).toBeNull();
    expect(PatientUtil.normalizePhone("98765x43210")).toBeNull();
    expect(PatientUtil.normalizePhone("9876543210 ext 2")).toBeNull();
    expect(PatientUtil.normalizePhone("९८७६५४३२१०")).toBeNull();
  });

  it("never expands a shortened number such as 9.00001E+09", () => {
    expect(PatientUtil.normalizePhone("9.00001E+09")).toBeNull();
    expect(PatientUtil.normalizePhone("9.87654321E9")).toBeNull();
    expect(PatientUtil.normalizePhone("9.876543210E+09")).toBeNull();
    expect(PatientUtil.phones("9.00001E+09")).toEqual([]);
  });

  it("gives a clear reason for each kind of mistake", () => {
    expect(PatientUtil.phoneReason("987654321")).toMatch(/too few digits/);
    expect(PatientUtil.phoneReason("98765432101")).toMatch(/too many digits|isn't an Indian mobile/);
    expect(PatientUtil.phoneReason("9.00001E+09")).toMatch(/Excel shortened.*Number or Text/);
    expect(PatientUtil.phoneReason("9.87654E+09")).toMatch(/Excel shortened/);
    expect(PatientUtil.phoneReason("98765x43210")).toMatch(/letters/);
    expect(PatientUtil.phoneReason("1E5")).toMatch(/Excel shortened/);
    expect(PatientUtil.phoneReason("5876543210")).toMatch(/start with 6, 7, 8 or 9/);
    expect(PatientUtil.phoneReason("+1 415 555 2671")).toMatch(/Indian mobile/);
  });
});

describe("guessing columns", () => {
  it("matches odd headings to our fields and uses each column once", () => {
    const mapping = HeadingUtil.guess(["S.No", "Patient_Name ", "Mobile No.", "Procedure", "Date of Discharge", "Treating Doctor", "Comorbidities", "Remarks"]);
    expect(mapping.fullName).toBe(1);
    expect(mapping.phone).toBe(2);
    expect(mapping.surgeryName).toBe(3);
    expect(mapping.dischargeDate).toBe(4);
    expect(mapping.doctorName).toBe(5);
    expect(mapping.conditions).toBe(6);
    expect(mapping.notes).toBe(7);
    expect(mapping.nurseName).toBeNull();
  });

  it("ignores dots, spaces, hyphens, brackets and case", () => {
    const mapping = HeadingUtil.guess(["Pt. Name", "Mob. No.", "D.O.D", "D.O.S", "Co-morbidities", "Rx on Discharge", "Age (yrs)"]);
    expect(mapping.fullName).toBe(0);
    expect(mapping.phone).toBe(1);
    expect(mapping.dischargeDate).toBe(2);
    expect(mapping.surgeryDate).toBe(3);
    expect(mapping.conditions).toBe(4);
    expect(mapping.medicines).toBe(5);
    expect(mapping.age).toBe(6);
  });

  it("never guesses Rx on Discharge as the discharge date, nor other near misses", () => {
    const mapping = HeadingUtil.guess(["Rx on Discharge"]);
    expect(mapping.dischargeDate).toBeNull();
    expect(HeadingUtil.fieldFor("Discharge Summary")).toBeNull();
    expect(HeadingUtil.fieldFor("Discharge Time")).toBeNull();
    expect(HeadingUtil.fieldFor("Name of Spouse")).toBeNull();
  });

  it("knows the headings seen on real discharge sheets", () => {
    const mapping = HeadingUtil.guess(["Name", "Mobile", "Procedure Done", "DOD", "Other Conditions", "Staff Nurse i/c"]);
    expect(mapping.surgeryName).toBe(2);
    expect(mapping.conditions).toBe(4);
    expect(mapping.nurseName).toBe(5);
    expect(HeadingUtil.guess(["Known Conditions"]).conditions).toBe(0);
    expect(HeadingUtil.fieldFor("Staff Nurse I/C")).toBe("nurseName");
    expect(HeadingUtil.fieldFor("PROCEDURE DONE")).toBe("surgeryName");
  });

  it("knows common Tamil headings", () => {
    const mapping = HeadingUtil.guess(["பெயர்", "கைபேசி எண்", "அறுவை சிகிச்சை", "வெளியேற்ற தேதி", "மருத்துவர்"]);
    expect(mapping.fullName).toBe(0);
    expect(mapping.phone).toBe(1);
    expect(mapping.surgeryName).toBe(2);
    expect(mapping.dischargeDate).toBe(3);
    expect(mapping.doctorName).toBe(4);
  });
});

describe("two numbers in one cell", () => {
  it("finds both, first first", () => {
    expect(PatientUtil.phones("98765 43210 / 98765 43211")).toEqual(["9876543210", "9876543211"]);
    expect(PatientUtil.phones("9876543210, 8765432109")).toEqual(["9876543210", "8765432109"]);
    expect(PatientUtil.phones("9876543210 and 8765432109")).toEqual(["9876543210", "8765432109"]);
    expect(PatientUtil.phones("98765432108765432109")).toEqual(["9876543210", "8765432109"]);
    expect(PatientUtil.phones("+91 98765-43210")).toEqual(["9876543210"]);
    expect(PatientUtil.phones("+91 98765-43210 9876543211")).toEqual(["9876543210", "9876543211"]);
  });

  it("names the pieces it ignored", () => {
    expect(PatientUtil.ignoredPhones("12345 / 9876543210")).toEqual(["12345"]);
    expect(PatientUtil.ignoredPhones("9876543210 / 9876543211")).toEqual([]);
    expect(PatientUtil.ignoredPhones("12345")).toEqual([]);
    expect(PatientUtil.ignoredPhones("9876543210")).toEqual([]);
  });

  it("skips a bad piece and keeps the good one", () => {
    expect(PatientUtil.phones("12345 / 9876543210")).toEqual(["9876543210"]);
    expect(PatientUtil.phones("12345 / 54321")).toEqual([]);
  });
});

describe("optional values", () => {
  it("only accepts words it knows", () => {
    expect(PatientUtil.parseLanguage("Tamil")).toBe("ta");
    expect(PatientUtil.parseLanguage("tablet")).toBeNull();
    expect(PatientUtil.parseGender("F")).toBe("female");
    expect(PatientUtil.parseGender("maybe")).toBeNull();
    expect(PatientUtil.parseAge("64 yrs")).toBe(64);
    expect(PatientUtil.parseAge("sixty")).toBeNull();
  });
});

describe("the search box", () => {
  it("matches percent and underscore as typed", () => {
    expect(PatientUtil.searchFilter("50%_x")).toContain("\\\\%");
    expect(PatientUtil.searchFilter("  ")).toBe("");
  });
});

describe("conditions and staff names", () => {
  it("splits several conditions in one cell", () => {
    expect(PatientUtil.splitConditions("Diabetes, HTN / Asthma and diabetes; nil")).toEqual(["Diabetes", "HTN", "Asthma"]);
  });

  it("matches a doctor's name without the title, and gives up when two could fit", () => {
    const staff = [{ fullName: "Dr. Arun Kumar" }, { fullName: "Priya Raman" }];
    expect(PatientUtil.matchStaff("arun kumar", staff)?.fullName).toBe("Dr. Arun Kumar");
    expect(PatientUtil.matchStaff("Dr Kumar", staff)?.fullName).toBe("Dr. Arun Kumar");
    expect(PatientUtil.matchStaff("Dr Nobody", staff)).toBeNull();
    expect(PatientUtil.matchStaff("r", [{ fullName: "Ra" }, { fullName: "Ri" }])).toBeNull();
  });
});
