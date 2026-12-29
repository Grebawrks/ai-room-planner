import "server-only";

import { InferenceClient } from "@huggingface/inference";

import { AiGenerationError } from "./aiError";
import {
  FALLBACK_HF_IMAGE_MODEL,
  GENERATION_TIMEOUT_MS,
  getHuggingFaceConfig,
  type HuggingFaceConfig,
} from "./config";
import type { GenerateRedesignInput, GeneratedImage, ImageEditContext } from "./generatedImage";

/**
 * Hugging Face image-to-image provider.
 *
 * ## Why this provider exists
 *
 * The Gemini path costs money per image. Hugging Face Inference Providers expose
 * open-weight *image-editing* models (FLUX.1 Kontext, Qwen-Image-Edit) on a free
 * tier that needs no card and no billing account, so the Studio keeps working
 * for anyone with just an access token.
 *
 * ## How an edit works
 *
 * Both models are instruction-driven editors: they take one source photo plus a
 * text instruction and return a new photo that reuses the source geometry. That
 * is exactly the contract the Studio needs, because the "after" image has to
 * show the *same* room. The prompt therefore leans on the structure lock instead
 * of trying to describe a room from scratch.
 *
 * ## Failure policy
 *
 * A fallback model is tried **only** when the primary one is missing or
 * temporarily unavailable (404 / 503 / "unavailable") and at least five seconds
 * of the shared deadline remain. Auth, billing, quota and timeout failures are
 * never retried: repeating them cannot succeed and would only burn the budget.
 *
 * The whole call — primary attempt plus possible fallback — shares one deadline
 * of `GENERATION_TIMEOUT_MS`, so the endpoint can never hang past 60 s.
 */

/** Minimal client surface, so tests can inject a fake without a network call. */
export interface ImageToImageClient {
  imageToImage: (
    args: {
      model: string;
      inputs: Blob;
      provider: "auto";
      parameters: { prompt: string };
    },
    options?: { signal?: AbortSignal; retry_on_error?: boolean },
  ) => Promise<Blob>;
}

export interface HuggingFaceDeps {
  /** Injected client; defaults to a real `InferenceClient`. */
  client?: ImageToImageClient;
  /** Injected clock; defaults to `Date.now`. */
  now?: () => number;
}

/**
 * Read an HTTP status off an unknown SDK error.
 *
 * The `@huggingface/inference` error classes nest the response as
 * `httpResponse.status`; other transports put it on `status` or `code`, so all
 * four shapes are checked.
 */
function statusOf(cause: unknown): number | undefined {
  if (typeof cause !== "object" || cause === null) return undefined;

  const record = cause as {
    status?: unknown;
    code?: unknown;
    httpResponse?: { status?: unknown };
    response?: { status?: unknown };
  };

  const candidates = [
    record.httpResponse?.status,
    record.response?.status,
    record.status,
    record.code,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate;
  }

  return undefined;
}

/** Compose a readable provider detail string for logs and dev responses. */
function detailOf(cause: unknown): string {
  const status = statusOf(cause);

  const message =
    cause instanceof Error
      ? cause.message
      : typeof cause === "object" && cause !== null && "message" in cause
        ? String((cause as { message?: unknown }).message ?? "")
        : String(cause ?? "");

  const body = readBodyHint(cause);
  const head = status !== undefined ? `${status}: ${message}` : message;

  return `${head}${body.length > 0 ? ` — ${body}` : ""}`.trim().slice(0, 600) || "unknown error";
}

/** Pull the provider's own error body text, when the SDK attached one. */
function readBodyHint(cause: unknown): string {
  if (typeof cause !== "object" || cause === null) return "";

  const record = cause as { httpResponse?: { body?: unknown }; body?: unknown };
  const body = record.httpResponse?.body ?? record.body;

  if (typeof body === "string") return body.slice(0, 300);

  if (typeof body === "object" && body !== null) {
    try {
      return JSON.stringify(body).slice(0, 300);
    } catch {
      return "";
    }
  }

  return "";
}

/**
 * True when the failure means "this model is not usable right now".
 *
 * Used to decide *whether* a fallback model may be tried; the error code itself
 * is chosen separately in `mapHuggingFaceError`.
 */
export function isModelUnavailableError(cause: unknown): boolean {
  const status = statusOf(cause);

  if (status === 404 || status === 503) return true;

  const lower = `${cause instanceof Error ? cause.message : ""} ${readBodyHint(cause)}`
    .toLowerCase();

  return (
    lower.includes("not found") ||
    lower.includes("does not exist") ||
    lower.includes("unavailable") ||
    lower.includes("currently loading") ||
    lower.includes("no provider") ||
    lower.includes("model_not_found") ||
    lower.includes("not supported")
  );
}

/** True when the failure is an aborted request or a real timeout. */
function isAbortError(cause: unknown): boolean {
  if (typeof cause !== "object" || cause === null) return false;

  const record = cause as { name?: unknown; code?: unknown };

  return (
    record.name === "AbortError" ||
    record.name === "TimeoutError" ||
    record.code === "ABORT_ERR" ||
    record.code === "ETIMEDOUT"
  );
}

/** Read a `Retry-After` hint when the provider supplies one. */
function readRetryAfterSeconds(cause: unknown): number | undefined {
  if (typeof cause !== "object" || cause === null) return undefined;

  const record = cause as { httpResponse?: { headers?: unknown } };
  const headers = record.httpResponse?.headers;

  if (headers instanceof Headers) {
    const raw = headers.get("retry-after");
    if (!raw) return undefined;

    const seconds = Number.parseInt(raw, 10);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
  }

  return undefined;
}

/**
 * Turn any Hugging Face / transport failure into a typed provider error.
 *
 * Exported so unit tests can pin the mapping without a network call, which is
 * the part of this module worth testing in isolation.
 *
 * The distinctions that matter for the user:
 *  - `BILLING_DISABLED` (402) is *not* `AI_NOT_CONFIGURED`: the token works, the
 *    account simply has no credits, so the advice is different.
 *  - 503 is `PROVIDER_BUSY`, not a hard failure: retrying later works.
 *  - 404 is `MODEL_NOT_FOUND`, which the caller turns into a fallback attempt.
 */
export function mapHuggingFaceError(cause: unknown): AiGenerationError {
  if (cause instanceof AiGenerationError) return cause;

  const detail = detailOf(cause);
  const status = statusOf(cause);
  const lower = detail.toLowerCase();

  if (isAbortError(cause)) {
    return new AiGenerationError(
      "The image model took too long to respond. Try again, or use a smaller photo.",
      "TIMEOUT",
      detail,
      cause,
    );
  }

  // 401: the token itself is wrong, so the server is effectively unconfigured.
  if (
    status === 401 ||
    lower.includes("invalid token") ||
    lower.includes("unauthorized") ||
    lower.includes("authentication")
  ) {
    return new AiGenerationError(
      "The Hugging Face token was rejected. Check HF_TOKEN in .env.local and that it has the Inference Providers permission.",
      "AI_NOT_CONFIGURED",
      detail,
      cause,
    );
  }

  // 402: the token is fine, the account has no credits. Never reported as
  // AI_NOT_CONFIGURED, because the fix is different and the message would lie.
  if (
    status === 402 ||
    lower.includes("insufficient credit") ||
    lower.includes("payment required") ||
    lower.includes("billing") ||
    lower.includes("out of credits")
  ) {
    return new AiGenerationError(
      "This Hugging Face account has no free inference credits left for this model. Wait for the monthly reset, pick another HF_IMAGE_MODEL, or set AI_PROVIDER=gemini.",
      "BILLING_DISABLED",
      detail,
      cause,
    );
  }

  if (
    status === 429 ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("quota")
  ) {
    return new AiGenerationError(
      "The free Hugging Face inference quota is momentarily used up. Wait a minute and try again.",
      "RATE_LIMITED",
      detail,
      cause,
      readRetryAfterSeconds(cause) ?? 60,
    );
  }

  // Checked before the generic model-unavailable branch so a busy provider is
  // reported as "try again", not as "the model does not exist".
  if (
    status === 503 ||
    lower.includes("currently loading") ||
    lower.includes("is busy") ||
    lower.includes("overloaded")
  ) {
    return new AiGenerationError(
      "The image model is busy or still loading on Hugging Face. Try again in a minute.",
      "PROVIDER_BUSY",
      detail,
      cause,
      readRetryAfterSeconds(cause) ?? 30,
    );
  }

  if (status === 404 || isModelUnavailableError(cause)) {
    return new AiGenerationError(
      "The configured Hugging Face image model is not available.",
      "MODEL_NOT_FOUND",
      detail,
      cause,
    );
  }

  if (status === 400 || status === 422) {
    return new AiGenerationError(
      "The image model rejected the request. Try a smaller or clearer photo.",
      "INVALID_PAYLOAD",
      detail,
      cause,
    );
  }

  return new AiGenerationError(
    "The Hugging Face request failed. Check the server log for the exact provider error.",
    "UPSTREAM_ERROR",
    detail,
    cause,
  );
}

/** Decode base64 into a `Blob` the SDK can upload as the source image. */
export function base64ToBlob(base64: string, mimeType: string): Blob {
  const bytes = Buffer.from(base64, "base64");

  // Copy into a plain ArrayBuffer: a Node Buffer is a view into a shared pool,
  // and a Blob should not retain that whole pool.
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);

  return new Blob([buffer], { type: mimeType });
}

/** Remove a `data:image/png;base64,` prefix if the caller included one. */
export function stripDataUrlPrefix(value: string): string {
  const commaIndex = value.indexOf(",");

  if (value.startsWith("data:") && commaIndex !== -1) {
    return value.slice(commaIndex + 1);
  }

  return value;
}

/**
 * Short architectural notes for the render card.
 *
 * Image-to-image models return pixels only, so the notes are written locally
 * from the choices the user already made. That is honest by construction rather
 * than an invented model claim.
 */
export function buildArchitectureNotes(context: ImageEditContext | undefined): string {
  if (!context) return "";

  const lock = context.structureLock
    ? "Structure lock on: walls, windows, doors, ceiling and camera angle preserved."
    : "Structure lock off: the model may reinterpret the room shell.";

  return `${context.styleLabel} · ${context.modeLabel} · ${context.intensityLabel} intensity. ${lock} Edited from your photo by a free Hugging Face image-to-image model.`;
}

/** Accept a real Blob, or a raw binary body some providers return. */
function toBlob(output: unknown): Blob | null {
  if (output instanceof Blob) return output;

  if (output instanceof ArrayBuffer) {
    return new Blob([output], { type: "image/png" });
  }

  if (ArrayBuffer.isView(output)) {
    const view = output as ArrayBufferView;
    const buffer = new ArrayBuffer(view.byteLength);
    new Uint8Array(buffer).set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));

    return new Blob([buffer], { type: "image/png" });
  }

  return null;
}

/** Convert the returned blob into the base64 data URL the API returns. */
async function toGeneratedImage(
  output: unknown,
  model: string,
  usedFallback: boolean,
  context: ImageEditContext | undefined,
): Promise<GeneratedImage> {
  const blob = toBlob(output);

  if (blob === null || blob.size === 0) {
    throw new AiGenerationError(
      "The image model returned no image. Try again, or use a different photo.",
      "NO_IMAGE_RETURNED",
      `model=${model} type=${typeof output}`,
    );
  }

  const buffer = await blob.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  const mimeType = blob.type.length > 0 ? blob.type : "image/png";

  return {
    dataUrl: `data:${mimeType};base64,${base64}`,
    base64,
    mimeType,
    notes: buildArchitectureNotes(context),
    model,
    usedFallback,
  };
}

/** One model attempt, bounded by the shared deadline. */
async function attempt(
  client: ImageToImageClient,
  model: string,
  blob: Blob,
  input: GenerateRedesignInput,
  deadline: number,
  now: () => number,
  usedFallback: boolean,
): Promise<GeneratedImage> {
  const remainingMs = deadline - now();

  if (remainingMs <= 1_000) {
    throw new AiGenerationError(
      "The image model took too long to respond. Try again, or use a smaller photo.",
      "TIMEOUT",
      "no time budget left before the attempt started",
    );
  }

  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, remainingMs);

  let output: Blob;

  try {
    output = await client.imageToImage(
      {
        model,
        inputs: blob,
        provider: "auto",
        parameters: { prompt: input.prompt },
      },
      {
        signal: controller.signal,
        // No hidden SDK retries: the shared 60 s budget must stay predictable.
        retry_on_error: false,
      },
    );
  } catch (cause) {
    if (timedOut) {
      throw new AiGenerationError(
        "The image model took too long to respond. Try again, or use a smaller photo.",
        "TIMEOUT",
        `model=${model} budget=${remainingMs}ms`,
      );
    }

    throw cause;
  } finally {
    clearTimeout(timer);
  }

  return toGeneratedImage(output, model, usedFallback, input.context);
}

/**
 * Generate a redesigned room image through Hugging Face.
 *
 * Throws `AiGenerationError` with a stable `code` for every failure mode, so the
 * route maps it to an HTTP status without string matching.
 */
export async function generateRedesignWithHuggingFace(
  input: GenerateRedesignInput,
  deps: HuggingFaceDeps = {},
): Promise<GeneratedImage> {
  const config: HuggingFaceConfig | null = getHuggingFaceConfig();

  if (config === null) {
    throw new AiGenerationError(
      "Hugging Face generation is not configured on this server.",
      "AI_NOT_CONFIGURED",
      "HF_TOKEN is missing or is still the .env.example placeholder",
    );
  }

  const now = deps.now ?? (() => Date.now());
  const deadline = now() + GENERATION_TIMEOUT_MS;

  const client: ImageToImageClient =
    deps.client ?? (new InferenceClient(config.token) as unknown as ImageToImageClient);

  const blob = base64ToBlob(stripDataUrlPrefix(input.imageBase64), input.mimeType);
  const primaryModel = config.model;

  try {
    return await attempt(client, primaryModel, blob, input, deadline, now, false);
  } catch (cause) {
    const primaryError = mapHuggingFaceError(cause);

    // Only "missing / temporarily unavailable" earns a second model, and only
    // with enough time left to finish the edit.
    const canFallback =
      isModelUnavailableError(cause) &&
      primaryModel !== FALLBACK_HF_IMAGE_MODEL &&
      deadline - now() > 5_000;

    if (!canFallback) throw primaryError;

    console.warn(
      `[ai] huggingface model "${primaryModel}" unavailable; retrying once with "${FALLBACK_HF_IMAGE_MODEL}"`,
      primaryError.detail ?? "",
    );

    try {
      return await attempt(client, FALLBACK_HF_IMAGE_MODEL, blob, input, deadline, now, true);
    } catch (fallbackCause) {
      const fallbackError = mapHuggingFaceError(fallbackCause);

      throw new AiGenerationError(
        `Neither "${primaryModel}" nor "${FALLBACK_HF_IMAGE_MODEL}" could render this room right now.`,
        fallbackError.code === "TIMEOUT" ? "TIMEOUT" : fallbackError.code,
        `${primaryError.detail ?? ""} | fallback: ${fallbackError.detail ?? ""}`
          .trim()
          .slice(0, 800),
        fallbackCause,
        fallbackError.retryAfterSeconds,
      );
    }
  }
}
