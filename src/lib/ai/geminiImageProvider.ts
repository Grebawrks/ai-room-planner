import "server-only";

import { GoogleGenAI } from "@google/genai";

import type { AiErrorCode } from "@/types/studio";

import { GENERATION_TIMEOUT_MS, getGeminiConfig } from "./config";

/**
 * Gemini image provider.
 *
 * Wraps the single call that turns a room photo plus a prompt into a redesigned
 * image. Everything provider-specific lives here so the API route only has to
 * deal with a typed result or a typed error.
 *
 * The call is deliberately not retried automatically: image generation is
 * expensive and a failed attempt usually means a request problem (bad key,
 * quota, blocked content) that a retry will not fix.
 */

export interface GeneratedImage {
  /** `data:image/...;base64,...` ready for an `<img src>`. */
  dataUrl: string;
  /** Raw base64 payload, without the data URL prefix. */
  base64: string;
  mimeType: string;
  /** The model's own short design commentary, or an empty string. */
  notes: string;
  /** Model that produced the image, for the technical footer. */
  model: string;
}

/** Typed failure carrying the code the API route returns to the client. */
export class GeminiGenerationError extends Error {
  constructor(
    message: string,
    readonly code: AiErrorCode,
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

/** Read the MIME type out of a data URL, falling back to the given default. */
export function mimeTypeFromDataUrl(value: string, fallback: string): string {
  if (!value.startsWith("data:")) return fallback;

  const match = /^data:([^;,]+)[;,]/.exec(value);
  return match?.[1] ?? fallback;
}

/**
 * Generate a redesigned room image.
 *
 * Throws `GeminiGenerationError` with a stable `code` for every failure mode so
 * the route can map it to an HTTP status without string matching.
 */
export async function generateRedesign(
  input: GenerateRedesignInput,
): Promise<GeneratedImage> {
  const config = getGeminiConfig();

  if (config === null) {
    throw new GeminiGenerationError(
      "AI generation is not configured on this server.",
      "AI_NOT_CONFIGURED",
    );
  }

  const ai = new GoogleGenAI({
    apiKey: config.apiKey,
    ...(config.useVertex ? { vertexai: true } : {}),
  });

  const base64 = stripDataUrlPrefix(input.imageBase64);

  // Race the request against a hard timeout: a stalled upstream call must not
  // hold the HTTP request open until the platform kills it.
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(
        new GeminiGenerationError(
          "The AI model took too long to respond. Try again, or use a smaller photo.",
          "TIMEOUT",
        ),
      );
    }, GENERATION_TIMEOUT_MS);
  });

  let response: Awaited<ReturnType<typeof ai.models.generateContent>>;

  try {
    response = await Promise.race([
      ai.models.generateContent({
        model: config.model,
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { data: base64, mimeType: input.mimeType } },
              { text: input.prompt },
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

  return extractResult(response, config.model);
}

/** Pull the image and the text out of a Gemini response. */
function extractResult(
  response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>,
  model: string,
): GeneratedImage {
  const candidate = response.candidates?.[0];
  const blockReason = response.promptFeedback?.blockReason;

  if (blockReason) {
    throw new GeminiGenerationError(
      `The request was blocked by the model's safety filters (${String(blockReason)}). Try a different photo or fewer changes.`,
      "SAFETY_BLOCKED",
    );
  }

  if (candidate?.finishReason === "SAFETY") {
    throw new GeminiGenerationError(
      "The generated result was blocked by safety filters. Try a different photo or a softer redesign.",
      "SAFETY_BLOCKED",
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
    );
  }

  return {
    dataUrl: `data:${imagePart.mimeType};base64,${imagePart.data}`,
    base64: imagePart.data,
    mimeType: imagePart.mimeType,
    notes: textParts.join(" ").slice(0, 1200),
    model,
  };
}

/**
 * Turn an SDK or transport error into a typed failure.
 *
 * The SDK surfaces HTTP status on `status`/`code`; message text is inspected
 * only as a last resort for the quota and permission cases, which do not always
 * carry a usable status.
 */
function mapUpstreamError(cause: unknown): GeminiGenerationError {
  const message =
    cause instanceof Error ? cause.message : "The AI model request failed.";

  const record = cause as { status?: number; code?: number } | null;
  const status = record?.status ?? record?.code;
  const lower = message.toLowerCase();

  if (status === 429 || lower.includes("quota") || lower.includes("resource_exhausted")) {
    return new GeminiGenerationError(
      "The AI quota for this key has been reached. Wait a while, or check your plan in Google AI Studio.",
      "QUOTA_EXCEEDED",
      cause,
    );
  }

  if (status === 401 || status === 403 || lower.includes("api key")) {
    return new GeminiGenerationError(
      "The Gemini API key was rejected. Check GEMINI_API_KEY in .env.local.",
      "AI_NOT_CONFIGURED",
      cause,
    );
  }

  if (status === 400) {
    return new GeminiGenerationError(
      "The AI model rejected the request. Try a smaller or clearer photo.",
      "INVALID_PAYLOAD",
      cause,
    );
  }

  return new GeminiGenerationError(
    `The AI model request failed: ${message}`,
    "UPSTREAM_ERROR",
    cause,
  );
}
