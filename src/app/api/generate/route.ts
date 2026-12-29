import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { isGeminiConfigured, resolveModelName } from "@/lib/ai/config";
import { generateRedesign, GeminiGenerationError } from "@/lib/ai/geminiImageProvider";
import { buildPromptPayload } from "@/lib/ai/promptBuilder";
import {
  checkRateLimit,
  clientIdentifier,
  GENERATE_LIMIT,
  GENERATE_WINDOW_MS,
} from "@/lib/ai/rateLimit";
import { validateProjectContent } from "@/lib/architecture/validation";
import { createEmptyProjectContent, STYLE_IDS } from "@/types/architecture";
import type { RoomProjectContent } from "@/types/architecture";
import type { AiErrorCode, AiStatus, GenerateFailure, GenerateResponse } from "@/types/studio";
import { INTENSITY_IDS, REDESIGN_MODE_IDS } from "@/types/studio";

/**
 * POST /api/generate
 *
 * Turns a room photo plus the Studio configuration into a redesigned image.
 *
 * Every failure returns a typed JSON body with a stable `code` so the UI can
 * show a specific message. A missing API key is a normal state, not a crash:
 * it returns 503 AI_NOT_CONFIGURED and the Studio explains how to enable it.
 */

/** 10 MB decoded ceiling, matching the client-side upload limit. */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const generateRequestSchema = z.object({
  imageBase64: z.string().min(1, "A room photo is required."),
  mimeType: z.enum(ALLOWED_MIME_TYPES),
  mode: z.enum(REDESIGN_MODE_IDS),
  intensity: z.enum(INTENSITY_IDS),
  structureLock: z.boolean(),
  // Validated against the real style ids, so a typo cannot reach the prompt.
  styleId: z.enum(STYLE_IDS),
  project: z.unknown(),
});

type GenerateRequestData = z.infer<typeof generateRequestSchema>;

/** Build a typed failure response. */
function fail(
  code: AiErrorCode,
  error: string,
  status: number,
  retryAfterSeconds?: number,
): NextResponse<GenerateFailure> {
  const body: GenerateFailure = { ok: false, code, error };

  if (retryAfterSeconds !== undefined) {
    body.retryAfterSeconds = retryAfterSeconds;
  }

  return NextResponse.json(body, { status });
}

/** HTTP status for each failure code. */
const STATUS_BY_CODE: Record<AiErrorCode, number> = {
  AI_NOT_CONFIGURED: 503,
  INVALID_PAYLOAD: 422,
  RATE_LIMITED: 429,
  TIMEOUT: 504,
  SAFETY_BLOCKED: 422,
  QUOTA_EXCEEDED: 429,
  UPSTREAM_ERROR: 502,
  NO_IMAGE_RETURNED: 502,
};

/**
 * Merge the client's project payload onto a known-good default.
 *
 * A half-filled object from the client must not produce `undefined` dimensions
 * in the prompt, so every field falls back to the empty project.
 */
function mergeProjectContent(data: GenerateRequestData): RoomProjectContent {
  const fallback = createEmptyProjectContent();
  const incoming =
    typeof data.project === "object" && data.project !== null
      ? (data.project as Partial<RoomProjectContent>)
      : {};

  const incomingStyle =
    typeof incoming.style === "object" && incoming.style !== null
      ? incoming.style
      : {};

  return {
    ...fallback,
    name: typeof incoming.name === "string" && incoming.name.length > 0
      ? incoming.name
      : fallback.name,
    roomType: incoming.roomType ?? fallback.roomType,
    dimensions: {
      widthM: incoming.dimensions?.widthM ?? fallback.dimensions.widthM,
      lengthM: incoming.dimensions?.lengthM ?? fallback.dimensions.lengthM,
      ceilingHeightM:
        incoming.dimensions?.ceilingHeightM === undefined
          ? fallback.dimensions.ceilingHeightM
          : incoming.dimensions.ceilingHeightM,
    },
    openings: {
      doors: incoming.openings?.doors ?? fallback.openings.doors,
      windows: incoming.openings?.windows ?? fallback.openings.windows,
    },
    naturalLight: incoming.naturalLight ?? fallback.naturalLight,
    existingFurniture: incoming.existingFurniture ?? fallback.existingFurniture,
    constraints: Array.isArray(incoming.constraints)
      ? incoming.constraints
      : fallback.constraints,
    style: {
      ...fallback.style,
      ...incomingStyle,
      // The style chosen in the Studio always wins over the stored one.
      styleId: data.styleId,
    },
    photo: null,
  };
}

export async function POST(request: NextRequest): Promise<NextResponse<GenerateResponse>> {
  // 1. Rate limit first: cheapest check, and it protects everything after.
  const limit = checkRateLimit(
    clientIdentifier(request.headers),
    GENERATE_LIMIT,
    GENERATE_WINDOW_MS,
  );

  if (!limit.allowed) {
    const retryAfterSeconds = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));

    return fail(
      "RATE_LIMITED",
      `Too many generations. Try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`,
      429,
      retryAfterSeconds,
    );
  }

  // 2. Configuration: a missing key is an expected state in local mode.
  if (!isGeminiConfigured()) {
    return fail(
      "AI_NOT_CONFIGURED",
      "AI generation is not configured. Add GEMINI_API_KEY to .env.local and restart the server.",
      503,
    );
  }

  // 3. Payload shape.
  let raw: unknown;

  try {
    raw = await request.json();
  } catch {
    return fail("INVALID_PAYLOAD", "The request body must be valid JSON.", 400);
  }

  const parsed = generateRequestSchema.safeParse(raw);

  if (!parsed.success) {
    const first = parsed.error.issues[0];

    return fail(
      "INVALID_PAYLOAD",
      first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid request.",
      422,
    );
  }

  const data = parsed.data;

  // 4. Image size, measured on the decoded bytes rather than the base64 string.
  const base64 = data.imageBase64.includes(",")
    ? data.imageBase64.slice(data.imageBase64.indexOf(",") + 1)
    : data.imageBase64;

  const approximateBytes = Math.floor((base64.length * 3) / 4);

  if (approximateBytes > MAX_IMAGE_BYTES) {
    return fail(
      "INVALID_PAYLOAD",
      "That photo is larger than 10 MB. Use a smaller image.",
      413,
    );
  }

  if (base64.length < 100) {
    return fail("INVALID_PAYLOAD", "That photo could not be read.", 422);
  }

  // 5. Room parameters, so the prompt is built from validated input.
  const projectContent = mergeProjectContent(data);

  const issues = validateProjectContent(projectContent);

  // Warnings about the room must not block a render; only unusable numbers do.
  const blocking = issues.filter(
    (issue) => issue.path.startsWith("dimensions.") || issue.path === "roomType",
  );

  if (blocking.length > 0) {
    return fail(
      "INVALID_PAYLOAD",
      "The room dimensions are not valid. Check the architectural specs.",
      422,
    );
  }

  // 6. Build the prompt and generate.
  const payload = buildPromptPayload(projectContent, {
    mode: data.mode,
    intensity: data.intensity,
    structureLock: data.structureLock,
  });

  try {
    const image = await generateRedesign({
      imageBase64: base64,
      mimeType: data.mimeType,
      prompt: payload.promptText,
    });

    return NextResponse.json(
      {
        ok: true as const,
        render: {
          id: `render-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          dataUrl: image.dataUrl,
          mimeType: image.mimeType,
          mode: data.mode,
          intensity: data.intensity,
          structureLock: data.structureLock,
          styleId: data.styleId,
          notes: image.notes,
          model: image.model,
          createdAt: new Date().toISOString(),
        },
      },
      { status: 200 },
    );
  } catch (cause) {
    if (cause instanceof GeminiGenerationError) {
      return fail(cause.code, cause.message, STATUS_BY_CODE[cause.code]);
    }

    return fail(
      "UPSTREAM_ERROR",
      "The AI model request failed unexpectedly. Try again.",
      502,
    );
  }
}

/** Status endpoint for the Studio status pill. */
export function GET(): NextResponse<AiStatus> {
  return NextResponse.json({
    configured: isGeminiConfigured(),
    model: resolveModelName(),
  });
}
