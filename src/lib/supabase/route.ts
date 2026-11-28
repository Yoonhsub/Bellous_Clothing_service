import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { requireSupabaseConfig } from "./env";
import type { Database } from "./database.types";

export function createRouteClient(request: NextRequest) {
  const { url, publishableKey } = requireSupabaseConfig();
  const cookies = new Map<string, { value: string; options: CookieOptions }>();
  const headers = new Headers({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, cacheHeaders) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          cookies.set(name, { value, options });
        });
        Object.entries(cacheHeaders).forEach(([name, value]) => headers.set(name, value));
      },
    },
  });

  return {
    supabase,
    withSession(response: NextResponse) {
      cookies.forEach(({ value, options }, name) => response.cookies.set(name, value, options));
      headers.forEach((value, name) => response.headers.set(name, value));
      return response;
    },
  };
}
