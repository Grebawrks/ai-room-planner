import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Session refresh proxy (Next.js 16 renamed `middleware` to `proxy`).
 *
 * Supabase access tokens are short lived. This runs before rendering, refreshes
 * an expiring token and writes the rotated cookies onto the response, so server
 * components always see a valid session.
 *
 * When Supabase is not configured the proxy is a no-op, keeping local mode free
 * of any auth overhead.
 */
export async function proxy(request: NextRequest) {
  const config = getSupabaseConfig();

  if (config === null) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        // Update the request so downstream code in this pass sees the new values…
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        // …then rebuild the response and attach the cookies for the browser.
        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Must be awaited: it is what actually triggers a refresh when needed.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  /**
   * Run on everything except static assets, so auth cookies stay fresh on real
   * navigations without slowing down file delivery.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
