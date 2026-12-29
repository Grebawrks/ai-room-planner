import "server-only";

import {
  AI_PROVIDER_IDS,
  type AiBackendMode,
  type AiProviderId,
  type AiProviderPreference,
} from "@/types/studio";

/**
 * Server-only AI configuration.
 *
 * Phase 4 shipped a single Gemini provider. Phase 5C added a second, free one:
 * Hugging Face image-to-image inference. Phase 5D moved that provider off the
 * paid Inference Providers router and onto public ZeroGPU Gradio Spaces, because
 * the router answers HTTP 402 without a card while the Spaces render for free
 * with nothing but an access token.
 *
 * Both providers stay available and are selected by `AI_PROVIDER`, so a missing
 * Hugging Face token never breaks an existing Gemini setup.
 *
 * Two things make the Gemini half more than a `process.env` wrapper:
 *
 * 1. **Vertex Express auto-detection.** Keys issued by Vertex AI Express Mode
 *    start with `AQ.` and fail to authenticate against the AI Studio endpoint.
 *    Without `vertexai: true` the SDK produces a confusing auth error, so the
 *    prefix is used to pick the backend automatically.
 * 2. **Model normalisation.** Earlier versions shipped `gemini-nano-banana-3`,
 *    which is not a valid model id on Express Mode. It is mapped to the current
 *    model so an existing `.env.local` keeps working without manual editing.
 *
 * No secret ever reaches the browser, so this module is guarded with
 * `server-only`: importing it from a Client Component is a build error rather
 * than a silent leak.
 */

/** Current Gemini image model, valid on both AI Studio and Vertex Express. */
export const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";

/** Used only when the primary Gemini model is not found on this backend. */
export const FALLBACK_IMAGE_MODEL = "gemini-2.5-flash-image";

/**
 * Display label for the free Space that renders the redesign.
 *
 * Phase 5D moved Hugging Face onto public ZeroGPU Gradio Spaces, so the model is
 * chosen by the Space rather than by a router model id. This label is what the
 * status pill shows; `HF_IMAGE_MODEL` can override it for display only.
 */
export const DEFAULT_HF_IMAGE_MODEL = "black-forest-labs/FLUX.1-Kontext-Dev";

/** Display label for the fallback Space. */
export const FALLBACK_HF_IMAGE_MODEL = "Qwen/Qwen-Image-Edit";

/**
 * Primary free ZeroGPU Space, confirmed live.
 *
 * Both Spaces are instruction-driven image *editors*: they take the room photo
 * plus a prompt and return an edited version of that same photo, which is
 * exactly the shape of a redesign request.
 */
export const DEFAULT_HF_SPACE_PRIMARY =
  "https://black-forest-labs-flux-1-kontext-dev.hf.space";

/** Fallback free ZeroGPU Space, confirmed live. */
export const DEFAULT_HF_SPACE_FALLBACK = "https://qwen-qwen-image-edit.hf.space";

/**
 * Budget for one Space render, including a possible fallback Space, on a normal
 * Node host (`next dev`, `next start`, a VM).
 *
 * 90 s rather than the Gemini 60 s: a ZeroGPU Space queues the request until a
 * physical GPU is free, so the first token can legitimately take a minute.
 */
export const HF_SPACE_TIMEOUT_MS = 90_000;

/**
 * Budget used inside a Vercel function.
 *
 * A Hobby function is capped at 60 s by `maxDuration` in the generate route, and
 * once that wall is hit Vercel answers with its own HTML 504 page — the client
 * gets a parse error instead of a readable message. Ending 5 s earlier keeps the
 * function alive while it returns its typed `TIMEOUT` JSON, so the Studio can
 * show "the Space took too long" rather than "unexpected token <".
 */
export const VERCEL_HF_SPACE_TIMEOUT_MS = 55_000;

/** True when this code is running inside a Vercel build or function. */
export function isVercelRuntime(): boolean {
  return process.env.VERCEL === "1";
}

/**
 * The render budget for the current host.
 *
 * Resolved per call rather than at module load so a test can flip `VERCEL`
 * without re-importing the module.
 */
export function resolveHfSpaceTimeoutMs(): number {
  return isVercelRuntime() ? VERCEL_HF_SPACE_TIMEOUT_MS : HF_SPACE_TIMEOUT_MS;
}

/**
 * A fallback Space is only attempted while this much budget remains.
 *
 * Below it, the second render would be cut off by the deadline anyway, so a
 * half-finished retry would only add latency to a request that already failed.
 */
export const HF_SPACE_FALLBACK_MIN_REMAINING_MS = 15_000;

/**
 * Old Gemini model ids mapped to their replacement.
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
  mode: Exclude<AiBackendMode, "huggingface">;
}

export interface HuggingFaceConfig {
  /** User access token from https://huggingface.co/settings/tokens. */
  token: string;
  /** Display label for the active Space (shown in the status pill). */
  model: string;
  /** Primary ZeroGPU Space base URL, without a trailing slash. */
  spacePrimary: string;
  /** Fallback ZeroGPU Space base URL, without a trailing slash. */
  spaceFallback: string;
}

/**
 * The provider that will actually serve the next request.
 *
 * Only the selected provider's credential is exposed; the other stays `null` so
 * a caller cannot accidentally use a backend that was not chosen.
 */
export interface ActiveAiProvider {
  provider: AiProviderId;
  /** Model that will be used for this provider. */
  model: string;
  /** Backend label for the status pill. */
  mode: AiBackendMode;
  /** True only when the selected provider has a usable credential. */
  configured: boolean;
  huggingface: HuggingFaceConfig | null;
  gemini: GeminiConfig | null;
}

/** Resolve an env model id to a valid one, following the alias table. */
export function normaliseModelName(raw: string | undefined): string {
  const value = typeof raw === "string" ? raw.trim() : "";

  if (value.length === 0) return DEFAULT_IMAGE_MODEL;

  return LEGACY_MODEL_ALIASES[value] ?? value;
}

/** Resolve the Hugging Face display label, falling back to the primary Space. */
export function normaliseHuggingFaceModel(raw: string | undefined): string {
  const value = typeof raw === "string" ? raw.trim() : "";

  return value.length === 0 ? DEFAULT_HF_IMAGE_MODEL : value;
}

/**
 * Normalise a Space URL typed into `.env.local`.
 *
 * Accepts `black-forest-labs-flux-1-kontext-dev.hf.space` without a scheme too,
 * because that is what the Space page shows in its "Embed this Space" box. A
 * trailing slash is removed so path concatenation stays predictable.
 */
export function normaliseSpaceUrl(raw: string | undefined, fallback: string): string {
  const value = typeof raw === "string" ? raw.trim() : "";

  if (value.length === 0) return fallback;

  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;

  return withScheme.replace(/\/+$/, "");
}

/**
 * Decide which Gemini backend a key belongs to.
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

/** True when the Gemini credential looks real enough to call the API. */
function isUsableHuggingFaceToken(token: string): boolean {
  if (token.length < 20) return false;
  if (token.startsWith("your-")) return false;

  // The literal variable name copied into the file by mistake.
  return token !== "HF_TOKEN";
}

/**
 * Read and validate the Hugging Face environment.
 *
 * A token alone switches `auto` mode over to Hugging Face without touching any
 * Gemini setting. The Spaces themselves need no credential for a public Space;
 * the token is sent so ZeroGPU can attribute the quota to the account instead of
 * the anonymous pool.
 */
export function getHuggingFaceConfig(): HuggingFaceConfig | null {
  const rawToken = process.env.HF_TOKEN;

  if (typeof rawToken !== "string") return null;

  const token = rawToken.trim();

  if (!isUsableHuggingFaceToken(token)) return null;

  return {
    token,
    model: normaliseHuggingFaceModel(process.env.HF_IMAGE_MODEL),
    spacePrimary: normaliseSpaceUrl(process.env.HF_SPACE_PRIMARY, DEFAULT_HF_SPACE_PRIMARY),
    spaceFallback: normaliseSpaceUrl(
      process.env.HF_SPACE_FALLBACK,
      DEFAULT_HF_SPACE_FALLBACK,
    ),
  };
}

/** True when AI generation is available on Hugging Face. */
export function isHuggingFaceConfigured(): boolean {
  return getHuggingFaceConfig() !== null;
}

/** True when AI generation is available on Gemini. */
export function isGeminiConfigured(): boolean {
  return getGeminiConfig() !== null;
}

/**
 * Parse `AI_PROVIDER`.
 *
 * An unknown or missing value degrades to `auto` rather than throwing: a typo in
 * `.env.local` must not take the Studio down.
 */
export function resolveProviderPreference(
  raw: string | undefined = process.env.AI_PROVIDER,
): AiProviderPreference {
  const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";

  return (AI_PROVIDER_IDS as readonly string[]).includes(value)
    ? (value as AiProviderPreference)
    : "auto";
}

/**
 * Pick the provider for the next request.
 *
 * `auto` prefers Hugging Face whenever `HF_TOKEN` is set, because that path is
 * free and needs no card. Otherwise it keeps the Gemini behaviour from Phase 4.
 * An explicit `AI_PROVIDER` always wins, even when that provider is not
 * configured: silently switching would hide a misconfiguration.
 *
 * The Hugging Face branch reports the *Space* rather than a router model id,
 * because since Phase 5D the render happens on a public ZeroGPU Gradio Space.
 */
export function resolveActiveProvider(): ActiveAiProvider {
  const preference = resolveProviderPreference();
  const huggingface = getHuggingFaceConfig();
  const gemini = getGeminiConfig();

  const provider: AiProviderId =
    preference === "huggingface"
      ? "huggingface"
      : preference === "gemini"
        ? "gemini"
        : huggingface !== null
          ? "huggingface"
          : "gemini";

  if (provider === "huggingface") {
    return {
      provider,
      mode: "huggingface",
      model: huggingface?.model ?? DEFAULT_HF_IMAGE_MODEL,
      configured: huggingface !== null,
      huggingface,
      gemini: null,
    };
  }

  return {
    provider,
    mode: gemini?.mode ?? resolveUnconfiguredGeminiMode(),
    model: gemini?.model ?? DEFAULT_IMAGE_MODEL,
    configured: gemini !== null,
    huggingface: null,
    gemini,
  };
}

/**
 * Backend a Gemini key *would* resolve to.
 *
 * Used only when Gemini is selected but nothing is configured, so the setup
 * instructions can still name the right endpoint.
 */
function resolveUnconfiguredGeminiMode(): Exclude<AiBackendMode, "huggingface"> {
  const rawKey = process.env.GEMINI_API_KEY?.trim() ?? "";

  return detectVertexMode(rawKey, process.env.GEMINI_USE_VERTEX)
    ? "vertex-express"
    : "ai-studio";
}

/** True when the active provider has a usable credential. */
export function isAiConfigured(): boolean {
  return resolveActiveProvider().configured;
}

/** Provider that will serve the next request. */
export function resolveProviderId(): AiProviderId {
  return resolveActiveProvider().provider;
}

/**
 * Model name for the client-facing status pill.
 *
 * Exposes the model (not a secret) so the Studio can show what will be used,
 * and still reports the provider's default when nothing is configured.
 */
export function resolveModelName(): string {
  return resolveActiveProvider().model;
}

/**
 * Backend mode for the status pill.
 *
 * Reads the model too, so the pill can be rendered without touching a secret.
 */
export function resolveBackendMode(): AiBackendMode {
  return resolveActiveProvider().mode;
}
