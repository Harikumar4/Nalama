import { describe, expect, it } from "vitest";
import { GuideConstant } from "@/lib/guide/constant";
import { EmbedClient } from "@/lib/guide/embed";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { SupabaseUtil } from "@/lib/supabase/util";

const url = () => `${SupabaseUtil.requireEnv(SupabaseConstant.ENV_URL)}${GuideConstant.EMBED_PATH}`;
const call = (headers: Record<string, string>, body: unknown) => fetch(url(), { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const dot = (a: number[], b: number[]) => a.reduce((sum, value, index) => sum + value * b[index], 0);

describe("the deployed embed function", () => {
  it("refuses a caller with no key or only the public key", async () => {
    const publicKey = SupabaseUtil.requireEnv(SupabaseConstant.ENV_PUBLISHABLE_KEY);
    const tries: Record<string, string>[] = [{}, { apikey: publicKey }, { apikey: publicKey, Authorization: `Bearer ${publicKey}` }];
    for (const headers of tries) {
      const response = await call(headers, { texts: ["wound care"] });
      expect(response.ok).toBe(false);
      expect([401, 403]).toContain(response.status);
    }
  });

  it("returns one normalised vector of the right size for each text, closer for the same subject", async () => {
    const [wound, dressing, sugar] = await EmbedClient.fromEnv().vectors(["How to care for the wound after knee surgery", "Keep the dressing dry and clean", "Check blood sugar before breakfast"]);
    for (const vector of [wound, dressing, sugar]) {
      expect(vector).toHaveLength(GuideConstant.VECTOR_SIZE);
      expect(dot(vector, vector)).toBeCloseTo(1, 2);
    }
    expect(dot(wound, dressing)).toBeGreaterThan(dot(wound, sugar));
  });

  it("refuses input that is too big or not a list of texts", async () => {
    const apikey = SupabaseUtil.requireEnv(SupabaseConstant.ENV_SECRET_KEY);
    for (const body of [{ texts: [] }, { texts: Array.from({ length: 9 }, () => "a") }, { texts: ["a".repeat(2401)] }, { texts: [1] }, { text: "a" }]) {
      expect((await call({ apikey }, body)).status).toBe(400);
    }
  });
});
