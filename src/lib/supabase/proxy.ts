import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./env";
import type { Database } from "./database.types";

export async function updateSession(request: NextRequest) {
  const config = getSupabaseConfig();

  // The public landing page and CI remain usable without a Supabase project.
  // Protected routes must separately require verified user claims.
  if (!config) return NextResponse.next({ request });

  const pendingCookies = new Map<string, { value: string; options: CookieOptions }>();
  const cacheHeaders = new Headers();

  const supabase = createServerClient<Database>(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          pendingCookies.set(name, { value, options });
        });
        // SSR may send cache headers only on the first cookie write.
        Object.entries(headers).forEach(([name, value]) => cacheHeaders.set(name, value));
      },
    },
  });

  // Verify/refresh before creating the response; getSession alone isn't verification.
  await supabase.auth.getClaims();

  const response = NextResponse.next({ request });
  pendingCookies.forEach(({ value, options }, name) => {
    response.cookies.set(name, value, options);
  });
  cacheHeaders.forEach((value, name) => response.headers.set(name, value));

  return response;
}
