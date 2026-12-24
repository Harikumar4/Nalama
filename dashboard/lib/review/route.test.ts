import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ReviewConstant } from "@/lib/review/constant";
import { ReviewRoute } from "@/lib/review/route";

const callId = "7f3d1c1e-2a55-4d0b-9a57-0c2f1f0f6f11";
const secret = "test-review-secret";
const before = process.env[ReviewConstant.ENV_SECRET];
let scheduled: (() => Promise<unknown>)[] = [];
let ran: string[] = [];

function post(body: string, authorization?: string): Promise<Response> {
  const request = new Request("http://localhost/api/review", { method: "POST", body, headers: authorization ? { authorization } : {} });
  return ReviewRoute.post(request, (work) => scheduled.push(work), async (id) => {
    ran.push(id);
    return "ready";
  });
}

beforeEach(() => {
  process.env[ReviewConstant.ENV_SECRET] = secret;
  scheduled = [];
  ran = [];
});

afterEach(() => {
  if (before === undefined) delete process.env[ReviewConstant.ENV_SECRET];
  else process.env[ReviewConstant.ENV_SECRET] = before;
});

describe("POST /api/review", () => {
  it("answers 202 at once and does the work afterwards", async () => {
    const response = await post(JSON.stringify({ callId }), `Bearer ${secret}`);
    expect(response.status).toBe(202);
    expect(ran).toEqual([]);
    await scheduled[0]();
    expect(ran).toEqual([callId]);
  });

  it.each([undefined, "Bearer wrong", "Bearer ", secret, `Basic ${secret}`, `Bearer ${secret}x`])("refuses the header %s with 401", async (header) => {
    expect((await post(JSON.stringify({ callId }), header)).status).toBe(401);
    expect(scheduled).toHaveLength(0);
  });

  it("always refuses when the secret is not set", async () => {
    for (const unset of ["", undefined]) {
      if (unset === undefined) delete process.env[ReviewConstant.ENV_SECRET];
      else process.env[ReviewConstant.ENV_SECRET] = unset;
      expect((await post(JSON.stringify({ callId }), "Bearer ")).status).toBe(401);
      expect((await post(JSON.stringify({ callId }), "Bearer undefined")).status).toBe(401);
    }
  });

  it.each(["not json", "{}", JSON.stringify({ callId: 7 }), JSON.stringify({ callId: "abc" }), "null"])("refuses the body %s with 400", async (body) => {
    const response = await post(body, `Bearer ${secret}`);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ success: false, error: "ReviewBadRequestError" });
    expect(scheduled).toHaveLength(0);
  });
});
