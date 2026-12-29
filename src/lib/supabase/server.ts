import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { getSupabaseConfig } from "./config";

/**
 * Server-side Supabase client for Server Components, Server Actions and Route
 * Handlers.
 *
 * A new client is created for every request — never shared — because it carries
 * that request's cookies. `setAll` is wrapped in a try/catch because Server
 * Components are not allowed to write cookies; in that situation the session is
 * refreshed by `src/proxy.ts` instead.
 */

export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();

  if (config === null) return null;

  const cookieStore = await cookies();

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: the proxy refreshes the session.
        }
      },
    },
  });
}

/** The signed-in user, or `null` when signed out or Supabase is not configured. */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();

  if (supabase === null) return null;

  // `getUser` validates the JWT with Supabase rather than trusting the cookie.
  const { data, error } = await supabase.auth.getUser();

  if (error) return null;

  return data.user;
}
