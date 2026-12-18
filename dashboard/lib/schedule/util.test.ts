import { describe, expect, it } from "vitest";
import { ScheduleUtil } from "@/lib/schedule/util";

describe("planning calls in India time", () => {
  it("skips calls that would already be past and keeps the rest in order", () => {
    const now = new Date("2026-12-18T06:00:00Z");
    const plan = ScheduleUtil.plan("2026-12-10", [14, 2, 7], "10:00", now);
    expect(plan.map((d) => d.toISOString())).toEqual(["2026-12-24T04:30:00.000Z"]);
  });

  it("is right around midnight: just after midnight in India is still the previous day in UTC", () => {
    const justAfterMidnightIst = new Date("2026-12-19T18:35:00Z");
    const plan = ScheduleUtil.plan("2026-12-18", [1, 2], "00:10", justAfterMidnightIst);
    expect(plan.map((d) => d.toISOString())).toEqual(["2026-12-19T18:40:00.000Z"]);
    expect(ScheduleUtil.local(justAfterMidnightIst)).toEqual({ date: "2026-12-20", time: "00:05" });
  });

  it("a call late in the evening in India is on that India date, not the UTC one", () => {
    const instant = ScheduleUtil.instant("2026-12-19", "23:30");
    expect(instant.toISOString()).toBe("2026-12-19T18:00:00.000Z");
    expect(ScheduleUtil.local(instant)).toEqual({ date: "2026-12-19", time: "23:30" });
  });

  it("checks calling hours by clock time", () => {
    expect(ScheduleUtil.insideHours("09:00", "09:00:00", "19:00:00")).toBe(true);
    expect(ScheduleUtil.insideHours("19:01", "09:00", "19:00")).toBe(false);
    expect(ScheduleUtil.insideHours("08:59", "09:00", "19:00")).toBe(false);
  });
});
