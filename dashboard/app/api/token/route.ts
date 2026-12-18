import { BadLanguageError, BadRequestError, TokenConfigError, TooManyCallsError } from "@/lib/livekit/error";
import { TokenRateLimit } from "@/lib/livekit/rateLimit";
import { TokenService } from "@/lib/livekit/token";
import { TokenUtil } from "@/lib/livekit/util";

export async function POST(request: Request): Promise<Response> {
  try {
    const language = await TokenUtil.language(request);
    TokenRateLimit.claim(request);
    const grant = await TokenService.issue(language);
    return Response.json({ success: true, ...grant });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return Response.json({ success: false, error: error.name, msg: error.message }, { status: 400 });
    }
    if (error instanceof BadLanguageError) {
      return Response.json(
        { success: false, error: error.name, msg: "That language isn't available yet." },
        { status: 400 },
      );
    }
    if (error instanceof TooManyCallsError) {
      return Response.json(
        { success: false, error: error.name, msg: "Too many calls right now. Please try again in a few minutes." },
        { status: 429 },
      );
    }
    if (error instanceof TokenConfigError) {
      return Response.json(
        { success: false, error: error.name, msg: "Live calls are not set up on this server." },
        { status: 503 },
      );
    }
    throw error;
  }
}
