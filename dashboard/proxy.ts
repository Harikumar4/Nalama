import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AuthConstant } from "@/lib/auth/constant";
import { AuthUtil } from "@/lib/auth/util";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { SupabaseUtil } from "@/lib/supabase/util";

export async function proxy(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    SupabaseUtil.requireEnv(SupabaseConstant.ENV_URL),
    SupabaseUtil.requireEnv(SupabaseConstant.ENV_PUBLISHABLE_KEY),
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const cookie of list) request.cookies.set(cookie.name, cookie.value);
          response = NextResponse.next({ request });
          for (const cookie of list) response.cookies.set(cookie.name, cookie.value, cookie.options);
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;
  if (!signedIn && AuthUtil.isProtected(path)) {
    const url = request.nextUrl.clone();
    url.pathname = AuthConstant.LOGIN_PATH;
    url.search = "";
    return NextResponse.redirect(url);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/login", "/onboard", "/staff/:path*", "/patients/:path*"],
};
