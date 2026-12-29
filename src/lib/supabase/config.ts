/**
 * Supabase configuration guard.
 *
 * The app must boot — and every page must render — even when the Supabase
 * environment variables are absent. That is the "local mode": projects live in
 * `localStorage` and nobody is prompted to sign in.
 *
 * `isSupabaseConfigured()` is the single switch the rest of the app asks about
 * backend availability. Keeping that decision in one function means a missing
 * key can never crash a page; it only downgrades the feature set.
 *
 * Note: `NEXT_PUBLIC_*` variables are inlined by Next.js at build time, so they
 * must be referenced as full `process.env.NEXT_PUBLIC_...` expressions rather
 * than destructured or read dynamically.
 */

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/**
 * Read and sanity-check the environment.
 *
 * Returns `null` when either variable is missing or obviously wrong, so callers
 * get one predictable "not configured" branch instead of juggling empty strings.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!isNonEmpty(url) || !isNonEmpty(anonKey)) return null;

  const trimmedUrl = url.trim();
  const trimmedKey = anonKey.trim();

  // A URL that does not start with http can only be a copy-paste accident, and
  // passing it to the SDK would throw on the first request.
  if (!/^https?:\/\//i.test(trimmedUrl)) return null;

  // The anon key is a JWT; anything drastically shorter is a placeholder.
  if (trimmedKey.length < 20) return null;

  return { url: trimmedUrl, anonKey: trimmedKey };
}

function isNonEmpty(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** True when both Supabase variables are present and look usable. */
export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

/** Name of the private storage bucket holding room photos. */
export const ROOM_PHOTOS_BUCKET = "room-photos";

/**
 * How long a signed photo URL stays valid, in seconds.
 * Short enough to stay private, long enough that a page view does not expire
 * while the user is reading it.
 */
export const SIGNED_URL_TTL_SECONDS = 60 * 5;
