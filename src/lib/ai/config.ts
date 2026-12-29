import "server-only";

/**
 * Gemini configuration, read only on the server.
 *
 * The API key must never reach the browser, so this module is guarded with
 * `server-only`: importing it from a Client Component is a build error rather
 * than a silent leak.
 *
 * The Studio has to stay usable without a key, so `getGeminiConfig()` returns
 * `null` instead of throwing. The API route turns that into a clean
 * `AI_NOT_CONFIGURED` response the UI can explain.
 */

/** Default image model. Nano Banana 3 is the highest-quality option. */
export const DEFAULT_IMAGE_MODEL = "gemini-nano-banana-3";

/**
 * Faster and cheaper alternative worth trying when latency or cost matters.
 * Documented here so the override is discoverable without leaving the code.
 */
export const FAST_IMAGE_MODEL = "gemini-3.1-flash-lite-image";

/** Hard ceiling for one generation call, in milliseconds. */
export const GENERATION_TIMEOUT_MS = 60_000;

export interface GeminiConfig {
  apiKey: string;
  model: string;
  /** `true` when the key is a Vertex AI Express key rather than AI Studio. */
  useVertex: boolean;
}

/**
 * Read and validate the Gemini environment.
 *
 * Returns `null` when the key is missing or obviously a placeholder, which is
 * the single "not configured" branch the rest of the server code checks.
 */
export function getGeminiConfig(): GeminiConfig | null {
  const rawKey = process.env.GEMINI_API_KEY;

  if (typeof rawKey !== "string") return null;

  const apiKey = rawKey.trim();

  // Empty, or the literal value from .env.example, both mean "not set".
  if (apiKey.length < 20) return null;
  if (apiKey.startsWith("your-") || apiKey === "GEMINI_API_KEY") return null;

  const rawModel = process.env.GEMINI_IMAGE_MODEL;
  const model =
    typeof rawModel === "string" && rawModel.trim().length > 0
      ? rawModel.trim()
      : DEFAULT_IMAGE_MODEL;

  return {
    apiKey,
    model,
    useVertex: process.env.GEMINI_USE_VERTEX?.trim().toLowerCase() === "true",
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
