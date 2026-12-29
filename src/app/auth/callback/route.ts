import { NextResponse, type NextRequest } from "next/server";

import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Supabase auth callback.
 *
 * Handles the `code` that Supabase appends to the confirmation and magic-link
 * emails, exchanges it for a session (which writes the auth cookies) and then
 * forwards the user on.
 *
 * `next` is restricted to a relative path so the endpoint cannot be used as an
 * open redirect that bounces users to an attacker's site.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const next = sanitizeNext(url.searchParams.get("next"));

  if (!isSupabaseConfigured() || !code) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  const supabase = await createSupabaseServerClient();

  if (supabase === null) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL("/login?error=callback", origin));
  }

  return NextResponse.redirect(new URL(next, origin));
}

/** Only allow same-site absolute paths such as `/projects`. */
function sanitizeNext(value: string | null): string {
  if (!value) return "/projects";
  if (!value.startsWith("/") || value.startsWith("//")) return "/projects";
  return value;
}
