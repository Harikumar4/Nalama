import { describe, expect, it } from "vitest";
import { ResultFormat } from "@/lib/result/format";
import { ResultLabelRule } from "@/lib/result/label";
import type { ResultFacts } from "@/lib/result/type";

const now = new Date("2026-12-24T10:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60000).toISOString();
const facts = (change: Partial<ResultFacts> = {}): ResultFacts => ({
  status: "completed", endReason: "finished", answeredAt: ago(30), endedAt: ago(25), level: "green", staffLevel: null, staffName: null,
  ashaLevel: null, reviewLevel: "green", reviewStatus: "ready", reviewStartedAt: ago(25), saidGoodbye: true, safetyAnswered: 4, ...change,
});
const label = (change: Partial<ResultFacts> = {}) => ResultLabelRule.label(facts(change), now);

describe("the label of a call", () => {
  it("gives none for a call never answered or not finished", () => {
    expect(label({ answeredAt: null })).toBeNull();
    for (const status of ["ringing", "in_progress", "missed", "declined", "cancelled", "scheduled"]) expect(label({ status })).toBeNull();
    expect(label({ status: "failed" })).not.toBeNull();
  });

  it("shows the staff level with who changed it", () => {
    expect(label({ staffLevel: "green", level: "green", reviewLevel: "red", staffName: "Nurse Priya" })).toEqual({ kind: "green", text: "Green", tags: ["Changed by Nurse Priya"] });
    expect(label({ staffLevel: "red", level: "red", staffName: null })?.tags).toEqual(["Changed by staff"]);
    expect(label({ staffLevel: "yellow", level: "yellow", staffName: "Dr Arun", reviewStatus: "running", reviewStartedAt: ago(1) })?.tags).toEqual(["Changed by Dr Arun", "Reading the call…"]);
    expect(label({ staffLevel: "yellow", level: "yellow", staffName: "Dr Arun", reviewStatus: "failed" })?.tags).toEqual(["Changed by Dr Arun", "Summary not ready"]);
  });

  it("shows red and yellow, with a tag when the call was not complete", () => {
    expect(label({ level: "red", reviewLevel: "red" })).toEqual({ kind: "red", text: "Red", tags: [] });
    expect(label({ level: "yellow", reviewLevel: "yellow", safetyAnswered: 2 })).toEqual({ kind: "yellow", text: "Yellow", tags: ["Checks incomplete"] });
    expect(label({ level: "red", reviewLevel: "red", endReason: "patient_hung_up", saidGoodbye: false })?.tags).toEqual(["Not complete"]);
  });

  it("shows green only when all four were answered and the call ended properly", () => {
    expect(label()).toEqual({ kind: "green", text: "Green", tags: [] });
    expect(label({ endReason: "time_limit", saidGoodbye: false })?.kind).toBe("green");
    expect(label({ endReason: "patient_hung_up", saidGoodbye: true })?.kind).toBe("green");
  });

  it("shows grey checks incomplete when the call finished without all four", () => {
    expect(label({ safetyAnswered: 3 })).toEqual({ kind: "checks_incomplete", text: "Checks incomplete", tags: [] });
    expect(label({ safetyAnswered: 0, endReason: "time_limit" })?.kind).toBe("checks_incomplete");
  });

  it("shows grey not complete otherwise, and when the patient said nothing", () => {
    expect(label({ endReason: "patient_hung_up", saidGoodbye: false })).toEqual({ kind: "not_complete", text: "Not complete", tags: [] });
    expect(label({ endReason: "dropped", saidGoodbye: null, safetyAnswered: 1 })?.kind).toBe("not_complete");
    expect(label({ endReason: "patient_hung_up", saidGoodbye: true, safetyAnswered: 3 })?.kind).toBe("not_complete");
    expect(label({ reviewStatus: "skipped", level: null, reviewLevel: null })?.kind).toBe("not_complete");
    expect(label({ status: "failed", endReason: "error", saidGoodbye: null, safetyAnswered: 0 })?.kind).toBe("not_complete");
  });

  it("says reading while the review runs or has just not started", () => {
    expect(label({ level: null, reviewLevel: null, reviewStatus: "running", reviewStartedAt: ago(6) })).toEqual({ kind: "reading", text: "Reading the call…", tags: [] });
    expect(label({ level: null, reviewLevel: null, reviewStatus: "none", endedAt: ago(2) })?.kind).toBe("reading");
  });

  it("says not ready when it failed, never started, or ran too long", () => {
    expect(label({ level: null, reviewLevel: null, reviewStatus: "failed" })).toEqual({ kind: "not_ready", text: "Summary not ready", tags: [] });
    expect(label({ level: null, reviewLevel: null, reviewStatus: "none", endedAt: ago(2.1) })?.kind).toBe("not_ready");
    expect(label({ level: null, reviewLevel: null, reviewStatus: "none", endedAt: null })?.kind).toBe("not_ready");
    expect(label({ level: null, reviewLevel: null, reviewStatus: "running", reviewStartedAt: ago(6.1) })?.kind).toBe("not_ready");
    expect(label({ level: null, reviewLevel: null, reviewStatus: "running", reviewStartedAt: null })?.kind).toBe("not_ready");
    expect(label({ level: null, reviewLevel: null })?.kind).toBe("not_ready");
  });

  it("keeps a level Asha already set while reading or after a failure", () => {
    expect(label({ level: "red", ashaLevel: "red", reviewLevel: null, reviewStatus: "running", reviewStartedAt: ago(1) })).toEqual({ kind: "red", text: "Red", tags: ["Reading the call…"] });
    expect(label({ level: "yellow", ashaLevel: "yellow", reviewLevel: null, reviewStatus: "failed" })).toEqual({ kind: "yellow", text: "Yellow", tags: ["Summary not ready"] });
  });

  it("says raised after the call only when the review went above Asha", () => {
    expect(label({ level: "red", ashaLevel: "yellow", reviewLevel: "red" })?.tags).toEqual(["Raised after the call"]);
    expect(label({ level: "yellow", ashaLevel: "green", reviewLevel: "yellow", safetyAnswered: 1 })?.tags).toEqual(["Raised after the call", "Checks incomplete"]);
    expect(label({ level: "red", ashaLevel: "red", reviewLevel: "yellow" })?.tags).toEqual([]);
    expect(label({ level: "red", ashaLevel: null, reviewLevel: "red" })?.tags).toEqual([]);
    expect(label({ staffLevel: "green", level: "green", ashaLevel: "yellow", reviewLevel: "red", staffName: "Nurse Priya" })?.tags).toEqual(["Changed by Nurse Priya"]);
  });
});

describe("formatting a result", () => {
  it("names staff by role", () => {
    expect(ResultFormat.staffName("nurse", "Priya")).toBe("Nurse Priya");
    expect(ResultFormat.staffName("doctor", "Arun")).toBe("Dr Arun");
    expect(ResultFormat.staffName("admin", "Meena")).toBe("Meena");
  });

  it("keeps Asha's own result visible once staff changed the level", () => {
    expect(ResultFormat.ashaResult(facts())).toBeNull();
    expect(ResultFormat.ashaResult(facts({ staffLevel: "green", ashaLevel: "yellow", reviewLevel: "red" }))).toBe("Asha's result: red");
    expect(ResultFormat.ashaResult(facts({ staffLevel: "red", ashaLevel: null, reviewLevel: "green" }))).toBe("Asha's result: green");
    expect(ResultFormat.ashaResult(facts({ staffLevel: "red", ashaLevel: null, reviewLevel: null }))).toBe("Asha's result: none yet");
  });

  it("never calls a half-checked call simply free of problems", () => {
    const headline = (change: Partial<ResultFacts>) => {
      const known = facts(change);
      const shown = ResultLabelRule.label(known, now);
      if (!shown) throw new Error("no label");
      return ResultFormat.headline({ facts: known, label: shown, headline: "No problems mentioned", summary: null, reasons: [], notAnswered: [], questions: [], notes: [], unseen: false, attempts: 1 });
    };
    expect(headline({})).toBe("No problems mentioned");
    expect(headline({ safetyAnswered: 0 })).toBe("No problems mentioned, but not everything was checked");
    expect(headline({ endReason: "patient_hung_up", saidGoodbye: false })).toBe("No problems mentioned, but not everything was checked");
    expect(headline({ reviewStatus: "skipped", level: null, reviewLevel: null })).toBe("The patient said nothing on this call.");
  });

  it("lists the safety questions not answered, in a fixed order", () => {
    expect(ResultFormat.notAnswered(["pain", "wound"])).toEqual(["Fever", "Medicines"]);
    expect(ResultFormat.notAnswered(["wound", "pain", "fever", "medicines"])).toEqual([]);
  });

  it("lists every planned question not answered, safety topics first with their words", () => {
    const planned = [
      { topic: null, question: "Is the swelling going down?", answered: false },
      { topic: "fever", question: "Have you had a fever?", answered: false },
      { topic: null, question: "Are you doing the exercises?", answered: true },
      { topic: null, question: "How are you sleeping?", answered: null },
      { topic: "wound", question: "How is the wound?", answered: true },
    ];
    expect(ResultFormat.notAnswered(["pain", "wound"], planned)).toEqual(["Fever: Have you had a fever?", "Medicines", "Is the swelling going down?", "How are you sleeping?"]);
  });

  it("allows another reading only when the database would", () => {
    expect(ResultFormat.canRetry("completed", "failed", 1, null, now)).toBe(true);
    expect(ResultFormat.canRetry("failed", "none", 0, null, now)).toBe(true);
    expect(ResultFormat.canRetry("completed", "failed", 5, null, now)).toBe(false);
    expect(ResultFormat.canRetry("completed", "ready", 1, null, now)).toBe(false);
    expect(ResultFormat.canRetry("completed", "skipped", 1, null, now)).toBe(false);
    expect(ResultFormat.canRetry("in_progress", "none", 0, null, now)).toBe(false);
    expect(ResultFormat.canRetry("completed", "running", 1, ago(4), now)).toBe(false);
    expect(ResultFormat.canRetry("completed", "running", 1, ago(6), now)).toBe(true);
  });

  it("gives each transcript line its own address", () => {
    expect(ResultFormat.lineId("abc", 7)).toBe("line-abc-7");
  });
});
