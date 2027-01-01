import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlanService, type PlanWriter } from "@/lib/plan/plan";
import { PlanStore } from "@/lib/plan/store";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { TestHospital } from "@/lib/test/fixture";

const one = new TestHospital(`${Math.random().toString(36).slice(2, 8)}p`);
const ids: Record<string, string> = {};
const writer: PlanWriter = { answer: async () => ({ questions: [{ question: "Did you sleep well?", source: "note", numbers: [1], topic: null }] }) };

beforeAll(async () => {
  await one.create();
  ids.knee = (await one.admin.db.from("care_topics").insert({ hospital_id: one.hospitalId, kind: "surgery", name: "Knee replacement" }).select("id").single()).data!.id;
  ids.patient = (await one.admin.db.from("patients").insert({ hospital_id: one.hospitalId, full_name: "Plan Patient", phone: "9000000072", surgery_id: ids.knee, discharge_date: "2026-12-20" }).select("id").single()).data!.id;
  await one.admin.db.from("instructions").insert({ hospital_id: one.hospitalId, patient_id: ids.patient, scope: "every_call", text: "Ask about sleep", written_by: one.admin.id });
});

afterAll(async () => {
  await one.destroy();
});

describe("the next-call plan in the database", () => {
  it("shows the four safety questions before anything is written", async () => {
    const view = await PlanService.view(one.admin.db, ids.patient);
    expect(view).toMatchObject({ status: "waiting", stuck: false, long: false, removed: [] });
    expect(view.questions.map((row) => row.topic)).toEqual(["wound", "pain", "fever", "medicines"]);
  });

  it("writes, saves and shows the plan, with no name or phone in the claim", async () => {
    const claim = await new PlanStore(SupabaseAdmin.client()).claim(ids.patient);
    expect(JSON.stringify(claim)).not.toMatch(/Plan Patient|9000000072/);
    await SupabaseAdmin.client().from("next_plans").update({ status: "waiting" }).eq("patient_id", ids.patient);
    expect(await PlanService.run(ids.patient, PlanStore.admin(), writer, async () => [])).toBe("ready");
    const view = await PlanService.view(one.admin.db, ids.patient);
    expect(view.status).toBe("ready");
    expect(view.questions.map((row) => row.source)).toEqual(["instruction", "basic", "basic", "basic", "basic"]);
    expect((await one.admin.db.rpc("add_next_question", { p_patient_id: ids.patient, p_text: "Are you eating well?" })).data).toBeTruthy();
    await SupabaseAdmin.client().from("next_plans").update({ status: "waiting" }).eq("patient_id", ids.patient);
    expect(await PlanService.run(ids.patient, PlanStore.admin(), writer, async () => [])).toBe("ready");
    expect((await PlanService.view(one.admin.db, ids.patient)).questions.map((row) => row.state)).toContain("added");
  });
});
