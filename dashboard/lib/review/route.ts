import { createHash, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { ReviewConstant } from "@/lib/review/constant";
import { ReviewBadRequestError } from "@/lib/review/error";
import { ReviewService } from "@/lib/review/service";
import type { ReviewStatus } from "@/lib/review/type";

type Schedule = (work: () => Promise<unknown>) => void;

type Run = (callId: string) => Promise<ReviewStatus>;

export class ReviewRoute {
  static async post(request: Request, schedule: Schedule = after, run: Run = ReviewService.run): Promise<Response> {
    if (!ReviewRoute.allowed(request.headers.get("authorization"))) return ReviewRoute.json({ success: false, error: "ReviewRefusedError", msg: ReviewConstant.MESSAGE.refused }, 401);
    try {
      const callId = await ReviewRoute.callId(request);
      schedule(() => run(callId));
      return ReviewRoute.json({ success: true, msg: ReviewConstant.MESSAGE.accepted }, 202);
    } catch (error) {
      if (error instanceof ReviewBadRequestError) return ReviewRoute.json({ success: false, error: error.name, msg: ReviewConstant.MESSAGE.badRequest }, 400);
      throw error;
    }
  }

  static allowed(header: string | null): boolean {
    const secret = process.env[ReviewConstant.ENV_SECRET];
    if (!secret || !header || !header.startsWith(ReviewConstant.BEARER)) return false;
    const given = createHash("sha256").update(header.slice(ReviewConstant.BEARER.length)).digest();
    return timingSafeEqual(given, createHash("sha256").update(secret).digest());
  }

  static async callId(request: Request): Promise<string> {
    const body = await ReviewRoute.body(request);
    const callId = typeof body === "object" && body !== null ? (body as Record<string, unknown>).callId : null;
    if (typeof callId !== "string" || !ReviewConstant.UUID.test(callId)) throw new ReviewBadRequestError("The call id is missing or not a UUID.");
    return callId;
  }

  static async body(request: Request): Promise<unknown> {
    try {
      return await request.json();
    } catch (error) {
      if (error instanceof SyntaxError) throw new ReviewBadRequestError("The body is not JSON.");
      throw error;
    }
  }

  static json(body: unknown, status: number): Response {
    return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  }
}
