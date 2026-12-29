"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "./config";

/**
 * Browser-side Supabase client.
 *
 * Returns `null` when Supabase is not configured, which is the signal every
 * caller uses to fall back to local mode. A singleton is reused so that auth
 * state listeners and session storage behave consistently across components.
 */

let cachedClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  const config = getSupabaseConfig();

  if (config === null) return null;

  if (cachedClient === null) {
    cachedClient = createBrowserClient(config.url, config.anonKey, {
      isSingleton: true,
    });
  }

  return cachedClient;
}
