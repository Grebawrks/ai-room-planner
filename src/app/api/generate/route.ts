import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { isAiGenerationError } from "@/lib/ai/aiError";
import {
  GENERATION_TIMEOUT_MS,
  resolveActiveProvider,
  type ActiveAiProvider,
} from "@/lib/ai/config";
import type { GeneratedImage, ImageEditContext } from "@/lib/ai/generatedImage";
import {
  generateRedesign,
  GeminiGenerationError,
} from "@/lib/ai/geminiImageProvider";
import { generateRedesignWithHuggingFace } from "@/lib/ai/huggingfaceImageProvider";
import { buildImageEditPrompt, buildPromptPayload } from "@/lib/ai/promptBuilder";
import {
  checkRateLimit,
  clientIdentifier,
  GENERATE_LIMIT,
  GENERATE_WINDOW_MS,
} from "@/lib/ai/rateLimit";
import { validateProjectContent } from "@/lib/architecture/validation";
import { createEmptyProjectContent, STYLE_IDS } from "@/types/architecture";
import type { RoomProjectContent } from "@/types/architecture";
import type { AiErrorCode, GenerateFailure, GenerateResponse } from "@/types/studio";
import { INTENSITY_IDS, REDESIGN_MODE_IDS } from "@/types/studio";

/**
 * Vercel Hobby caps a function at 10 s by default, which a queued ZeroGPU render
 * cannot meet. 60 s is the maximum the Hobby plan allows on this runtime, and it
 * pairs with the 55 s provider budget in `huggingfaceImageProvider.ts`: the
 * provider gives up first, so the user receives a typed JSON `TIMEOUT` instead of
 * Vercel's HTML 504 page.
 */
export const maxDuration = 60;

/** Reads `process.env` per request; a cached response would freeze the provider. */
export const dynamic = "force-dynamic";

/**
 * POST /api/generate
 *
 * Turns a room photo plus the Studio configuration into a redesigned image.
 *
 * Phase 5C made the provider modular: the route asks `config.ts` which provider
 * will serve the request and dispatches to it. Hugging Face is free and needs no
 * card, Gemini stays available as the paid alternative, and the client never has
 * to know which one ran.
 *
 * Every failure returns a typed JSON body with a stable `code`, and in
 * development also a `detail` field carrying the raw provider message, so a
 * billing, quota or model error is diagnosable instead of guessed at. A missing
 * credential is a normal state, not a crash: it returns 503 AI_NOT_CONFIGURED
 * and the Studio explains how to enable it.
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

/** Include `detail` only outside production. */
function includeDetail(): boolean {
  return process.env.NODE_ENV !== "production";
}

/** Build a typed failure response. */
function fail(
  code: AiErrorCode,
  error: string,
  status: number,
  options: { retryAfterSeconds?: number; detail?: string } = {},
): NextResponse<GenerateFailure> {
  const body: GenerateFailure = { ok: false, code, error };

  if (options.retryAfterSeconds !== undefined) {
    body.retryAfterSeconds = options.retryAfterSeconds;
  }

  if (options.detail && includeDetail()) {
    body.detail = options.detail;
  }

  return NextResponse.json(body, { status });
}

/**
 * HTTP status for each failure code.
 *
 * `BILLING_DISABLED` deliberately maps to 402 and not 503: the credentials are
 * valid, the account simply has no credits, and collapsing the two would send
 * the user looking for a token problem that does not exist.
 */
const STATUS_BY_CODE: Record<AiErrorCode, number> = {
  AI_NOT_CONFIGURED: 503,
  BILLING_DISABLED: 402,
  INVALID_PAYLOAD: 422,
  RATE_LIMITED: 429,
  TIMEOUT: 504,
  SAFETY_BLOCKED: 422,
  QUOTA_EXCEEDED: 429,
  PROVIDER_BUSY: 503,
  UPSTREAM_ERROR: 502,
  NO_IMAGE_RETURNED: 502,
  // Never returned to a client; mapped to a fallback attempt instead.
  MODEL_NOT_FOUND: 502,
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
    typeof incoming.style === "object" && incoming.style !== null ? incoming.style : {};

  return {
    ...fallback,
    name:
      typeof incoming.name === "string" && incoming.name.length > 0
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

/**
 * Run the redesign on whichever provider is active.
 *
 * The two providers take different prompt shapes: Gemini reads a long structured
 * description happily, while the Hugging Face editors expect a short,
 * imperative edit instruction. `buildImageEditPrompt` produces the latter.
 */
async function runProvider(
  active: ActiveAiProvider,
  data: GenerateRequestData,
  base64: string,
  projectContent: RoomProjectContent,
): Promise<GeneratedImage> {
  const options = {
    mode: data.mode,
    intensity: data.intensity,
    structureLock: data.structureLock,
  } as const;

  const payload = buildPromptPayload(projectContent, options);

  const deadline = Date.now() + GENERATION_TIMEOUT_MS;

  if (active.provider === "huggingface") {
    const context: ImageEditContext = {
      styleLabel: payload.style.label,
      modeLabel: payload.studio?.modeLabel ?? "Redesign",
      intensityLabel: payload.studio?.intensityLabel ?? "Balanced",
      structureLock: data.structureLock,
    };

    return generateRedesignWithHuggingFace({
      imageBase64: base64,
      mimeType: data.mimeType,
      prompt: buildImageEditPrompt(payload),
      context,
    });
  }

  return generateRedesign(
    {
      imageBase64: base64,
      mimeType: data.mimeType,
      prompt: payload.promptText,
    },
    deadline,
  );
}

export async function POST(request: NextRequest): Promise<NextResponse<GenerateResponse>> {
  // 1. Rate limit first: it is the cheapest check and protects everything after.
  //    One user request counts once, even when the provider falls back to a
  //    second model.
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
      { retryAfterSeconds },
    );
  }

  // 2. Configuration: a missing credential is an expected state in local mode.
  const active = resolveActiveProvider();

  if (!active.configured) {
    const hint =
      active.provider === "huggingface"
        ? "Add HF_TOKEN to .env.local and restart the server."
        : "Add GEMINI_API_KEY to .env.local and restart the server.";

    return fail(
      "AI_NOT_CONFIGURED",
      `AI generation is not configured. ${hint}`,
      503,
      {
        detail: `provider=${active.provider} mode=${active.mode} model=${active.model}`,
      },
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

  // 4. Image size, measured on decoded bytes rather than the base64 string.
  const base64 = data.imageBase64.includes(",")
    ? data.imageBase64.slice(data.imageBase64.indexOf(",") + 1)
    : data.imageBase64;

  const approximateBytes = Math.floor((base64.length * 3) / 4);

  if (approximateBytes > MAX_IMAGE_BYTES) {
    return fail("INVALID_PAYLOAD", "That photo is larger than 10 MB. Use a smaller image.", 413);
  }

  if (base64.length < 100) {
    return fail("INVALID_PAYLOAD", "That photo could not be read.", 422);
  }

  // 5. Room parameters, so the prompt is built from validated input.
  const projectContent = mergeProjectContent(data);
  const issues = validateProjectContent(projectContent);

  // Room warnings must not block a render; only unusable numbers do.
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

  // 6. Build the prompt on the active provider and generate. For Gemini one
  //    deadline covers the whole request, so a model fallback receives whatever
  //    time the first attempt left; the Hugging Face provider owns its own.
  try {
    const image = await runProvider(active, data, base64, projectContent);

    if (image.usedFallback) {
      console.info(`[ai] ${active.provider} served with fallback model "${image.model}"`);
    }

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
          // The model that actually produced the image, even after a fallback.
          model: image.model,
          createdAt: new Date().toISOString(),
        },
      },
      { status: 200 },
    );
  } catch (cause) {
    // Both provider classes carry the same fields; the guard keeps the route
    // independent of which SDK threw.
    if (isAiGenerationError(cause) || cause instanceof GeminiGenerationError) {
      const code = cause.code;

      // The exact provider message goes to the server log, always.
      console.error(
        `[ai] generation failed provider=${active.provider} code=${code} detail=${cause.detail ?? "none"}`,
      );

      if (code === "MODEL_NOT_FOUND") {
        const hint =
          active.provider === "huggingface"
            ? "Check HF_IMAGE_MODEL, or leave it empty to use the default editor."
            : "Check GEMINI_IMAGE_MODEL.";

        return fail(
          "UPSTREAM_ERROR",
          `The configured image model is not available on this backend. ${hint}`,
          502,
          { detail: cause.detail },
        );
      }

      // Only the Hugging Face error carries a provider retry hint; Gemini's
      // class was written before that field existed, so it is read defensively.
      const retryAfterSeconds =
        "retryAfterSeconds" in cause && typeof cause.retryAfterSeconds === "number"
          ? cause.retryAfterSeconds
          : undefined;

      return fail(code, cause.message, STATUS_BY_CODE[code], {
        detail: cause.detail,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      });
    }

    console.error(`[ai] unexpected generation failure provider=${active.provider}`, cause);

    return fail(
      "UPSTREAM_ERROR",
      "The AI model request failed unexpectedly. Try again.",
      502,
      { detail: cause instanceof Error ? cause.message : String(cause) },
    );
  }
}
