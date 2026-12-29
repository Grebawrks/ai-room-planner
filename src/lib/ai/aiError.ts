import "server-only";

import type { AiErrorCode } from "@/types/studio";

/**
 * Shared, typed failure for image providers.
 *
 * Phase 5C introduced a second provider (Hugging Face) next to Gemini. The API
 * route must not care which SDK failed, only *why*, so every provider failure is
 * normalised to a stable `code` the route maps to an HTTP status. The Gemini
 * provider keeps its own historical class; both carry the same fields, so the
 * route can accept either through `isAiGenerationError`.
 */
export class AiGenerationError extends Error {
  constructor(
    message: string,
    readonly code: AiErrorCode,
    /** Raw provider message, surfaced only in development. */
    readonly detail?: string,
    readonly cause?: unknown,
    /** Provider hint for how long to wait before retrying, in seconds. */
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "AiGenerationError";
  }
}

/** Narrow structural shape every provider error must satisfy. */
export interface AiGenerationFailure {
  code: AiErrorCode;
  message: string;
  detail?: string;
  retryAfterSeconds?: number;
}

/**
 * Structural guard for "is this one of our typed provider failures?".
 *
 * `instanceof` would only match `AiGenerationError`, while Gemini still throws
 * its own class with an identical field set. Checking the fields keeps both
 * providers working without forcing one to import the other's module.
 */
export function isAiGenerationError(cause: unknown): cause is AiGenerationFailure {
  if (typeof cause !== "object" || cause === null) return false;

  const record = cause as { code?: unknown; message?: unknown };

  return typeof record.code === "string" && typeof record.message === "string";
}
