import { ReviewRoute } from "@/lib/review/route";

export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  return ReviewRoute.post(request);
}
