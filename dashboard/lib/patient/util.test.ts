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
    expect(PatientUtil.normalizePhone("9876543210.0")).toBe("9876543210");
    expect(PatientUtil.normalizePhone("9.87654321E9")).toBe("9876543210");
  });

  it("refuses numbers that are too short", () => {
    expect(PatientUtil.normalizePhone("12345")).toBeNull();
    expect(PatientUtil.normalizePhone("call later")).toBeNull();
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
