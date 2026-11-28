import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/route";
import { getSiteUrl } from "@/lib/auth/site-url";

export async function GET(request: NextRequest) {
  const siteUrl = getSiteUrl();
  const failure = () => NextResponse.redirect(new URL("/login?notice=confirmation_error", siteUrl), {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
  const code = request.nextUrl.searchParams.get("code");
  if (!code || request.nextUrl.searchParams.has("error")) return failure();

  try {
    const { supabase, withSession } = createRouteClient(request);
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session) return withSession(failure());
    // Never redirect to a caller-provided URL after authentication.
    return withSession(NextResponse.redirect(new URL("/account", siteUrl)));
  } catch {
    return failure();
  }
}
