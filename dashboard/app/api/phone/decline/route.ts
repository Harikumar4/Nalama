import { PhoneRoute } from "@/lib/phone/route";

export async function POST(request: Request): Promise<Response> {
  return PhoneRoute.decline(request);
}
