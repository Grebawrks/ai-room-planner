import { beforeEach, describe, expect, it } from "vitest";

import {
  checkRateLimit,
  clientIdentifier,
  GENERATE_LIMIT,
  GENERATE_WINDOW_MS,
  resetRateLimits,
} from "./rateLimit";

/**
 * Tests for the in-memory rate limiter.
 *
 * Time is injected rather than mocked so the window behaviour is deterministic
 * and the tests never wait on a real clock.
 */

const T0 = 1_700_000_000_000;

beforeEach(() => {
  resetRateLimits();
});

describe("checkRateLimit", () => {
  it("allows the first request and reports the remaining budget", () => {
    const result = checkRateLimit("client-a", 10, 60_000, T0);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
    expect(result.resetAt).toBe(T0 + 60_000);
  });

  it("allows exactly `limit` requests inside one window", () => {
    for (let index = 0; index < 5; index += 1) {
      expect(checkRateLimit("client-b", 5, 60_000, T0).allowed).toBe(true);
    }
  });

  it("blocks the request after the limit is reached", () => {
    for (let index = 0; index < 3; index += 1) {
      checkRateLimit("client-c", 3, 60_000, T0);
    }

    const blocked = checkRateLimit("client-c", 3, 60_000, T0);

    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("resets once the window expires", () => {
    for (let index = 0; index < 2; index += 1) {
      checkRateLimit("client-d", 2, 60_000, T0);
    }

    expect(checkRateLimit("client-d", 2, 60_000, T0 + 1).allowed).toBe(false);

    const afterWindow = checkRateLimit("client-d", 2, 60_000, T0 + 60_001);

    expect(afterWindow.allowed).toBe(true);
    expect(afterWindow.remaining).toBe(1);
  });

  it("tracks each client separately", () => {
    for (let index = 0; index < 2; index += 1) {
      checkRateLimit("client-e", 2, 60_000, T0);
    }

    expect(checkRateLimit("client-e", 2, 60_000, T0).allowed).toBe(false);
    expect(checkRateLimit("client-f", 2, 60_000, T0).allowed).toBe(true);
  });

  it("keeps the original window end while requests are counted", () => {
    const first = checkRateLimit("client-g", 5, 60_000, T0);
    const second = checkRateLimit("client-g", 5, 60_000, T0 + 30_000);

    expect(second.resetAt).toBe(first.resetAt);
  });

  it("uses the documented production limits", () => {
    expect(GENERATE_LIMIT).toBe(10);
    expect(GENERATE_WINDOW_MS).toBe(10 * 60 * 1000);
  });
});

describe("clientIdentifier", () => {
  it("uses the first address in x-forwarded-for", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.7, 70.41.3.18, 150.172.238.178",
    });

    expect(clientIdentifier(headers)).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip", () => {
    const headers = new Headers({ "x-real-ip": "198.51.100.22" });
    expect(clientIdentifier(headers)).toBe("198.51.100.22");
  });

  it("returns a stable placeholder when no address is present", () => {
    expect(clientIdentifier(new Headers())).toBe("unknown");
  });

  it("trims padding around the forwarded address", () => {
    const headers = new Headers({ "x-forwarded-for": "  192.0.2.1  " });
    expect(clientIdentifier(headers)).toBe("192.0.2.1");
  });
});
