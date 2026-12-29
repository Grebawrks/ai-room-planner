import "server-only";

import type { AiBackendMode } from "@/types/studio";

/**
 * Gemini configuration, read only on the server.
 *
 * Two things make this module more than a `process.env` wrapper:
 *
 * 1. **Vertex Express auto-detection.** Keys issued by Vertex AI Express Mode
 *    start with `AQ.` and fail to authenticate against the AI Studio endpoint.
 *    Without `vertexai: true` the SDK produces a confusing auth error, so the
 *    prefix is used to pick the backend automatically.
 * 2. **Model normalisation.** Earlier versions shipped `gemini-nano-banana-3`,
 *    which is not a valid model id on Express Mode. It is mapped to the current
 *    model so an existing `.env.local` keeps working without manual editing.
 *
 * The API key must never reach the browser, so this module is guarded with
 * `server-only`: importing it from a Client Component is a build error rather
 * than a silent leak.
 */

/** Current image model, valid on both AI Studio and Vertex Express. */
export const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";

/** Used only when the primary model is not found on this backend. */
export const FALLBACK_IMAGE_MODEL = "gemini-2.5-flash-image";

/**
 * Old model ids mapped to their replacement.
 *
 * Kept as data rather than an `if` so a future rename is a one-line change.
 */
export const LEGACY_MODEL_ALIASES: Readonly<Record<string, string>> = {
  "gemini-nano-banana-3": DEFAULT_IMAGE_MODEL,
};

/** Prefix used by Vertex AI Express Mode keys. */
export const VERTEX_KEY_PREFIX = "AQ.";

/** Hard ceiling for one generation request, including any fallback attempt. */
export const GENERATION_TIMEOUT_MS = 60_000;

export interface GeminiConfig {
  apiKey: string;
  /** Configured model after alias normalisation. */
  model: string;
  /** `true` when the key belongs to Vertex AI Express Mode. */
  useVertex: boolean;
  mode: AiBackendMode;
}

/** Resolve an env model id to a valid one, following the alias table. */
export function normaliseModelName(raw: string | undefined): string {
  const value = typeof raw === "string" ? raw.trim() : "";

  if (value.length === 0) return DEFAULT_IMAGE_MODEL;

  return LEGACY_MODEL_ALIASES[value] ?? value;
}

/**
 * Decide which backend a key belongs to.
 *
 * An explicit `GEMINI_USE_VERTEX=true` wins, but the `AQ.` prefix is treated as
 * authoritative too: a Vertex Express key simply cannot talk to AI Studio.
 */
export function detectVertexMode(
  apiKey: string,
  explicitFlag: string | undefined,
): boolean {
  if (explicitFlag?.trim().toLowerCase() === "true") return true;

  return apiKey.startsWith(VERTEX_KEY_PREFIX);
}

/**
 * Read and validate the Gemini environment.
 *
 * Returns `null` when the key is missing or obviously a placeholder, which is
 * the single "not configured" branch the rest of the server code checks.
 */
export function getGeminiConfig(): GeminiConfig | null {
  // The key is never logged or returned to the client; only used here.
  const rawKey = process.env.GEMINI_API_KEY;

  if (typeof rawKey !== "string") return null;

  const apiKey = rawKey.trim();

  // Empty, or the literal placeholder from .env.example, both mean "not set".
  if (apiKey.length < 20) return null;
  if (apiKey.startsWith("your-") || apiKey === "GEMINI_API_KEY") return null;

  const useVertex = detectVertexMode(apiKey, process.env.GEMINI_USE_VERTEX);

  return {
    apiKey,
    model: normaliseModelName(process.env.GEMINI_IMAGE_MODEL),
    useVertex,
    mode: useVertex ? "vertex-express" : "ai-studio",
  };
}

/** True when AI generation is available. Safe to call from any server code. */
export function isGeminiConfigured(): boolean {
  return getGeminiConfig() !== null;
}

/**
 * Model name for the client-facing status pill.
 *
 * Exposes the model (not a secret) so the Studio can show what will be used,
 * and still reports the default when nothing is configured.
 */
export function resolveModelName(): string {
  return getGeminiConfig()?.model ?? DEFAULT_IMAGE_MODEL;
}

/**
 * Backend mode for the status pill.
 *
 * Reads the model too, so the pill can be rendered without touching the key.
 */
export function resolveBackendMode(): AiBackendMode {
  const config = getGeminiConfig();

  if (config !== null) return config.mode;

  // Nothing configured: still report what an `AQ.` key would resolve to, so the
  // setup instructions can be accurate.
  const rawKey = process.env.GEMINI_API_KEY?.trim() ?? "";

  return detectVertexMode(rawKey, process.env.GEMINI_USE_VERTEX)
    ? "vertex-express"
    : "ai-studio";
}
