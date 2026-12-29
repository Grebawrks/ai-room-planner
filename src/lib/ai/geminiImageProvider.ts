import "server-only";

import { GoogleGenAI } from "@google/genai";

import type { AiErrorCode } from "@/types/studio";

import {
  FALLBACK_IMAGE_MODEL,
  GENERATION_TIMEOUT_MS,
  getGeminiConfig,
} from "./config";

/**
 * Gemini image provider.
 *
 * Wraps the call that turns a room photo plus a prompt into a redesigned image.
 * Everything provider-specific lives here so the API route only deals with a
 * typed result or a typed error.
 *
 * ## Fallback rules
 *
 * A fallback attempt is made **only** when the primary model is not found on the
 * configured backend (404 / model-not-found). Quota, safety, timeout and auth
 * failures are never retried: repeating them wastes the user's money and the
 * remaining time budget, and cannot succeed.
 *
 * The whole operation shares one deadline (`GENERATION_TIMEOUT_MS`), so a
 * fallback receives whatever time the first attempt left behind.
 */

export interface GeneratedImage {
  /** `data:image/...;base64,...` ready for an `<img src>`. */
  dataUrl: string;
  /** Raw base64 payload, without the data URL prefix. */
  base64: string;
  mimeType: string;
  /** The model's own short design commentary, or an empty string. */
  notes: string;
  /** Model that actually produced the image. */
  model: string;
  /** True when the documented fallback model had to be used. */
  usedFallback: boolean;
}

/** Typed failure carrying the code the API route returns to the client. */
export class GeminiGenerationError extends Error {
  constructor(
    message: string,
    readonly code: AiErrorCode,
    /** Raw provider message, surfaced only in development. */
    readonly detail?: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "GeminiGenerationError";
  }
}

export interface GenerateRedesignInput {
  /** Base64 image payload. A `data:` prefix is tolerated and stripped. */
  imageBase64: string;
  mimeType: string;
  prompt: string;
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
 * Detect a "model does not exist on this backend" failure.
 *
 * Google returns 404 with `NOT_FOUND`, or a message naming the model. Both are
 * matched because the SDK does not always expose a status code.
 */
export function isModelNotFoundError(cause: unknown): boolean {
  const message = cause instanceof Error ? cause.message : String(cause ?? "");
  const lower = message.toLowerCase();

  const record = cause as { status?: number; code?: number } | null;
  const status = record?.status ?? record?.code;

  if (status === 404) return true;

  return (
    lower.includes("not_found") ||
    lower.includes("not found") ||
    lower.includes("does not exist") ||
    lower.includes("invalid model") ||
    lower.includes("model not supported") ||
    lower.includes("unsupported model")
  );
}

/** Read a status code off an unknown SDK error. */
function statusOf(cause: unknown): number | undefined {
  const record = cause as { status?: number; code?: number } | null;
  return record?.status ?? record?.code;
}

/** Compose a readable provider detail string for logs and dev responses. */
function detailOf(cause: unknown): string {
  if (cause instanceof Error) {
    const status = statusOf(cause);
    return status !== undefined ? `${status}: ${cause.message}` : cause.message;
  }

  return String(cause ?? "unknown error");
}

/**
 * Generate a redesigned room image.
 *
 * Throws `GeminiGenerationError` with a stable `code` for every failure mode so
 * the route can map it to an HTTP status without string matching.
 */
export async function generateRedesign(
  input: GenerateRedesignInput,
  deadline: number = Date.now() + GENERATION_TIMEOUT_MS,
): Promise<GeneratedImage> {
  const config = getGeminiConfig();

  if (config === null) {
    throw new GeminiGenerationError(
      "AI generation is not configured on this server.",
      "AI_NOT_CONFIGURED",
    );
  }

  // `vertexai: true` is mandatory for `AQ.` Express Mode keys; both are decided
  // in config.ts so this call site stays honest about what it received.
  const ai = new GoogleGenAI({
    apiKey: config.apiKey,
    ...(config.useVertex ? { vertexai: true } : {}),
  });

  const base64 = stripDataUrlPrefix(input.imageBase64);
  const primaryModel = config.model;

  try {
    return await attempt(ai, primaryModel, base64, input.mimeType, input.prompt, deadline, false);
  } catch (cause) {
    if (!(cause instanceof GeminiGenerationError)) {
      throw mapUpstreamError(cause);
    }

    // Only a missing model earns a second attempt, and only with time to spare.
    const canFallback =
      cause.code === "MODEL_NOT_FOUND" &&
      primaryModel !== FALLBACK_IMAGE_MODEL &&
      deadline - Date.now() > 5_000;

    if (!canFallback) throw cause;

    console.warn(
      `[ai] model "${primaryModel}" not available on ${config.mode}; retrying with "${FALLBACK_IMAGE_MODEL}"`,
      cause.detail ?? "",
    );

    try {
      return await attempt(
        ai,
        FALLBACK_IMAGE_MODEL,
        base64,
        input.mimeType,
        input.prompt,
        deadline,
        true,
      );
    } catch (fallbackCause) {
      if (fallbackCause instanceof GeminiGenerationError) {
        throw new GeminiGenerationError(
          `Neither "${primaryModel}" nor "${FALLBACK_IMAGE_MODEL}" is available on this key's backend.`,
          fallbackCause.code === "TIMEOUT" ? "TIMEOUT" : "UPSTREAM_ERROR",
          `${cause.detail ?? ""} | fallback: ${fallbackCause.detail ?? ""}`.trim(),
          fallbackCause,
        );
      }

      throw mapUpstreamError(fallbackCause);
    }
  }
}

/** One model attempt, bounded by the shared deadline. */
async function attempt(
  ai: GoogleGenAI,
  model: string,
  base64: string,
  mimeType: string,
  prompt: string,
  deadline: number,
  usedFallback: boolean,
): Promise<GeneratedImage> {
  const remainingMs = deadline - Date.now();

  if (remainingMs <= 1_000) {
    throw new GeminiGenerationError(
      "The AI model took too long to respond. Try again, or use a smaller photo.",
      "TIMEOUT",
    );
  }

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(
        new GeminiGenerationError(
          "The AI model took too long to respond. Try again, or use a smaller photo.",
          "TIMEOUT",
        ),
      );
    }, remainingMs);
  });

  let response: Awaited<ReturnType<typeof ai.models.generateContent>>;

  try {
    response = await Promise.race([
      ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { data: base64, mimeType } },
              { text: prompt },
            ],
          },
        ],
        config: {
          responseModalities: ["IMAGE", "TEXT"],
        },
      }),
      timeout,
    ]);
  } catch (cause) {
    if (cause instanceof GeminiGenerationError) throw cause;
    throw mapUpstreamError(cause);
  } finally {
    if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
  }

  return extractResult(response, model, usedFallback);
}

/** Pull the image and the text out of a Gemini response. */
function extractResult(
  response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>,
  model: string,
  usedFallback: boolean,
): GeneratedImage {
  const candidate = response.candidates?.[0];
  const blockReason = response.promptFeedback?.blockReason;

  if (blockReason) {
    throw new GeminiGenerationError(
      `The request was blocked by the model's safety filters (${String(blockReason)}). Try a different photo or fewer changes.`,
      "SAFETY_BLOCKED",
      String(blockReason),
    );
  }

  if (candidate?.finishReason === "SAFETY") {
    throw new GeminiGenerationError(
      "The generated result was blocked by safety filters. Try a different photo or a softer redesign.",
      "SAFETY_BLOCKED",
      "finishReason: SAFETY",
    );
  }

  const parts = candidate?.content?.parts ?? [];

  let imagePart: { data: string; mimeType: string } | null = null;
  const textParts: string[] = [];

  for (const part of parts) {
    const inline = part.inlineData;

    if (inline?.data && !imagePart) {
      imagePart = {
        data: inline.data,
        mimeType: inline.mimeType ?? "image/png",
      };
    }

    if (typeof part.text === "string" && part.text.trim().length > 0) {
      textParts.push(part.text.trim());
    }
  }

  if (imagePart === null) {
    throw new GeminiGenerationError(
      "The model returned no image. Try again, or switch to a different photo.",
      "NO_IMAGE_RETURNED",
      `finishReason: ${candidate?.finishReason ?? "unknown"}`,
    );
  }

  return {
    dataUrl: `data:${imagePart.mimeType};base64,${imagePart.data}`,
    base64: imagePart.data,
    mimeType: imagePart.mimeType,
    notes: textParts.join(" ").slice(0, 1200),
    model,
    usedFallback,
  };
}

/**
 * Turn an SDK or transport error into a typed failure.
 *
 * Model-not-found is mapped to `MODEL_NOT_FOUND`, which the caller turns into a
 * fallback attempt rather than a user-facing error.
 */
function mapUpstreamError(cause: unknown): GeminiGenerationError {
  const detail = detailOf(cause);
  const message = cause instanceof Error ? cause.message : "The AI model request failed.";
  const status = statusOf(cause);
  const lower = message.toLowerCase();

  if (isModelNotFoundError(cause)) {
    return new GeminiGenerationError(
      "The configured image model is not available on this backend.",
      "MODEL_NOT_FOUND",
      detail,
      cause,
    );
  }

  if (status === 429 || lower.includes("quota") || lower.includes("resource_exhausted")) {
    return new GeminiGenerationError(
      "The AI quota for this key has been reached. Wait a while, or check your billing in Google Cloud.",
      "QUOTA_EXCEEDED",
      detail,
      cause,
    );
  }

  if (status === 401 || status === 403 || lower.includes("api key") || lower.includes("permission")) {
    return new GeminiGenerationError(
      "The Gemini API key was rejected. Check GEMINI_API_KEY and that Vertex AI Express Mode is enabled for it.",
      "AI_NOT_CONFIGURED",
      detail,
      cause,
    );
  }

  if (status === 400) {
    return new GeminiGenerationError(
      "The AI model rejected the request. Try a smaller or clearer photo.",
      "INVALID_PAYLOAD",
      detail,
      cause,
    );
  }

  return new GeminiGenerationError(
    "The AI model request failed. Check the server log for the exact provider error.",
    "UPSTREAM_ERROR",
    detail,
    cause,
  );
}
