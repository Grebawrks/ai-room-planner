import { describe, expect, it } from "vitest";

import { getSupabaseConfig, isSupabaseConfigured, ROOM_PHOTOS_BUCKET } from "./config";

/**
 * Tests for the configuration guard.
 *
 * The critical property is that a missing or malformed variable returns `null`
 * rather than throwing: that is what keeps the app alive in local mode.
 */

const ENV_URL = "NEXT_PUBLIC_SUPABASE_URL";
const ENV_KEY = "NEXT_PUBLIC_SUPABASE_ANON_KEY";

/** Run `fn` with a specific pair of environment values, then restore. */
function withEnv(url: string | undefined, key: string | undefined, fn: () => void): void {
  const originalUrl = process.env[ENV_URL];
  const originalKey = process.env[ENV_KEY];

  if (url === undefined) delete process.env[ENV_URL];
  else process.env[ENV_URL] = url;

  if (key === undefined) delete process.env[ENV_KEY];
  else process.env[ENV_KEY] = key;

  try {
    fn();
  } finally {
    if (originalUrl === undefined) delete process.env[ENV_URL];
    else process.env[ENV_URL] = originalUrl;

    if (originalKey === undefined) delete process.env[ENV_KEY];
    else process.env[ENV_KEY] = originalKey;
  }
}

const VALID_KEY = "a".repeat(40);

describe("getSupabaseConfig", () => {
  it("returns null when both variables are missing", () => {
    withEnv(undefined, undefined, () => {
      expect(getSupabaseConfig()).toBeNull();
    });
  });

  it("returns null when only the URL is set", () => {
    withEnv("https://example.supabase.co", undefined, () => {
      expect(getSupabaseConfig()).toBeNull();
    });
  });

  it("returns null when only the key is set", () => {
    withEnv(undefined, VALID_KEY, () => {
      expect(getSupabaseConfig()).toBeNull();
    });
  });

  it("returns null when a value is an empty string", () => {
    withEnv("", "", () => {
      expect(getSupabaseConfig()).toBeNull();
    });
  });

  it("returns null when a value is only whitespace", () => {
    withEnv("   ", "   ", () => {
      expect(getSupabaseConfig()).toBeNull();
    });
  });

  it("returns null when the URL is not http(s)", () => {
    withEnv("example.supabase.co", VALID_KEY, () => {
      expect(getSupabaseConfig()).toBeNull();
    });
  });

  it("returns null when the key is implausibly short", () => {
    withEnv("https://example.supabase.co", "short", () => {
      expect(getSupabaseConfig()).toBeNull();
    });
  });

  it("returns the trimmed values for a valid pair", () => {
    withEnv(`  https://example.supabase.co  `, `  ${VALID_KEY}  `, () => {
      expect(getSupabaseConfig()).toEqual({
        url: "https://example.supabase.co",
        anonKey: VALID_KEY,
      });
    });
  });

  it("accepts an http URL, which self-hosted Supabase uses locally", () => {
    withEnv("http://localhost:54321", VALID_KEY, () => {
      expect(getSupabaseConfig()).not.toBeNull();
    });
  });
});

describe("isSupabaseConfigured", () => {
  it("is false without configuration", () => {
    withEnv(undefined, undefined, () => {
      expect(isSupabaseConfigured()).toBe(false);
    });
  });

  it("is true with a valid pair", () => {
    withEnv("https://example.supabase.co", VALID_KEY, () => {
      expect(isSupabaseConfigured()).toBe(true);
    });
  });
});

describe("ROOM_PHOTOS_BUCKET", () => {
  it("matches the bucket created by the SQL migration", () => {
    expect(ROOM_PHOTOS_BUCKET).toBe("room-photos");
  });
});
