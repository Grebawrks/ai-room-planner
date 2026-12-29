import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AiGenerationError } from "./aiError";
import { DEFAULT_HF_IMAGE_MODEL, FALLBACK_HF_IMAGE_MODEL, GENERATION_TIMEOUT_MS } from "./config";
import {
  base64ToBlob,
  buildArchitectureNotes,
  generateRedesignWithHuggingFace,
  isModelUnavailableError,
  mapHuggingFaceError,
  stripDataUrlPrefix,
  type ImageToImageClient,
} from "./huggingfaceImageProvider";

/**
 * Tests for the Hugging Face provider.
 *
 * No test performs a network call: the SDK client is replaced with a fake, and
 * the clock is injected where the deadline matters. The two things worth pinning
 * down are the *error mapping* (because a wrong code sends the user looking for
 * the wrong fix) and the *fallback policy* (because a wrong retry burns the free
 * quota without any chance of succeeding).
 */

const ENV = {
  hfToken: "HF_TOKEN",
  hfModel: "HF_IMAGE_MODEL",
  provider: "AI_PROVIDER",
} as const;

const original = Object.fromEntries(
  Object.values(ENV).map((key) => [key, process.env[key]]),
) as Record<string, string | undefined>;

const HF_TOKEN = `hf_${"a".repeat(34)}`;

function setEnv(values: Partial<Record<string, string | undefined>>): void {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

beforeEach(() => {
  setEnv({
    [ENV.hfToken]: HF_TOKEN,
    [ENV.hfModel]: undefined,
    [ENV.provider]: "huggingface",
  });
});

afterEach(() => {
  setEnv(original);
  vi.restoreAllMocks();
});

/** A 1x1 PNG, enough to exercise the base64/blob round trip. */
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/** Build a fake error that looks like the SDK's provider API error. */
function httpError(status: number, body: string): Error {
  const error = new Error(`Request failed with status ${status}`);

  return Object.assign(error, {
    httpResponse: { status, body, headers: new Headers() },
  });
}

/** A fake client that answers with a tiny PNG blob. */
function pngClient(model?: string): ImageToImageClient {
  return {
    imageToImage: vi.fn(async () => {
      void model;
      return new Blob([Buffer.from(PNG_BASE64, "base64")], { type: "image/png" });
    }),
  };
}

describe("mapHuggingFaceError", () => {
  it("maps 401 to AI_NOT_CONFIGURED, because the token itself is wrong", () => {
    const error = mapHuggingFaceError(httpError(401, "Invalid credentials"));

    expect(error.code).toBe("AI_NOT_CONFIGURED");
    expect(error.detail).toContain("401");
  });

  it("maps 402 to BILLING_DISABLED and never to AI_NOT_CONFIGURED", () => {
    // This distinction is the whole point: the token is valid, the account just
    // has no credits, so the user must not be told to re-check HF_TOKEN.
    const error = mapHuggingFaceError(httpError(402, "Payment required"));

    expect(error.code).toBe("BILLING_DISABLED");
    expect(error.code).not.toBe("AI_NOT_CONFIGURED");
  });

  it("recognises a 402 that only mentions credits in the body", () => {
    const error = mapHuggingFaceError(httpError(400, "You have insufficient credit"));

    expect(error.code).toBe("BILLING_DISABLED");
  });

  it("maps 429 to RATE_LIMITED with a retry hint", () => {
    const error = mapHuggingFaceError(httpError(429, "Too many requests"));

    expect(error.code).toBe("RATE_LIMITED");
    expect(error.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("honours a Retry-After header", () => {
    const cause = Object.assign(new Error("busy"), {
      httpResponse: { status: 429, headers: new Headers({ "retry-after": "17" }) },
    });

    expect(mapHuggingFaceError(cause).retryAfterSeconds).toBe(17);
  });

  it("maps 503 to PROVIDER_BUSY, not to a hard failure", () => {
    for (const body of [
      "Model is currently loading",
      "The provider is busy",
      "Service unavailable",
    ]) {
      expect(mapHuggingFaceError(httpError(503, body)).code).toBe("PROVIDER_BUSY");
    }
  });

  it("maps 404 to MODEL_NOT_FOUND so the caller can retry with a fallback", () => {
    expect(mapHuggingFaceError(httpError(404, "Not found")).code).toBe("MODEL_NOT_FOUND");
  });

  it("maps an aborted request to TIMEOUT", () => {
    const abort = Object.assign(new Error("The operation was aborted"), {
      name: "AbortError",
    });

    expect(mapHuggingFaceError(abort).code).toBe("TIMEOUT");
  });

  it("maps 400 to INVALID_PAYLOAD", () => {
    expect(mapHuggingFaceError(httpError(400, "Bad image")).code).toBe("INVALID_PAYLOAD");
  });

  it("falls back to UPSTREAM_ERROR for an unknown failure", () => {
    const error = mapHuggingFaceError(new Error("socket hang up"));

    expect(error.code).toBe("UPSTREAM_ERROR");
    expect(error.detail).toContain("socket hang up");
  });

  it("passes an existing AiGenerationError through unchanged", () => {
    const original = new AiGenerationError("nope", "PROVIDER_BUSY", "detail");

    expect(mapHuggingFaceError(original)).toBe(original);
  });

  it("never leaks the token into the detail", () => {
    const error = mapHuggingFaceError(httpError(500, "internal error"));

    expect(error.detail ?? "").not.toContain(HF_TOKEN);
    expect(error.message).not.toContain(HF_TOKEN);
  });
});

describe("isModelUnavailableError", () => {
  it("is true for 404 and 503", () => {
    expect(isModelUnavailableError(httpError(404, ""))).toBe(true);
    expect(isModelUnavailableError(httpError(503, ""))).toBe(true);
  });

  it("is true for textual 'no provider' answers", () => {
    expect(isModelUnavailableError(new Error("No provider available for this model"))).toBe(true);
  });

  it("is false for auth and billing failures, which must not be retried", () => {
    expect(isModelUnavailableError(httpError(401, "unauthorized"))).toBe(false);
    expect(isModelUnavailableError(httpError(402, "payment required"))).toBe(false);
  });
});

describe("helpers", () => {
  it("strips a data URL prefix and leaves a bare payload alone", () => {
    expect(stripDataUrlPrefix(`data:image/png;base64,${PNG_BASE64}`)).toBe(PNG_BASE64);
    expect(stripDataUrlPrefix(PNG_BASE64)).toBe(PNG_BASE64);
  });

  it("decodes base64 into a blob with the requested mime type", async () => {
    const blob = base64ToBlob(PNG_BASE64, "image/png");

    expect(blob.type).toBe("image/png");
    expect(blob.size).toBeGreaterThan(0);
    expect(new Uint8Array(await blob.arrayBuffer())[0]).toBe(0x89);
  });

  it("writes notes that name the style, mode and lock state", () => {
    const notes = buildArchitectureNotes({
      styleLabel: "Scandinavian",
      modeLabel: "Full Redesign",
      intensityLabel: "Balanced",
      structureLock: true,
    });

    expect(notes).toContain("Scandinavian");
    expect(notes).toContain("Full Redesign");
    expect(notes).toContain("Balanced");
    expect(notes.toLowerCase()).toContain("structure lock on");
  });

  it("says the lock is off when the user disabled it", () => {
    const notes = buildArchitectureNotes({
      styleLabel: "Modern",
      modeLabel: "Declutter",
      intensityLabel: "Subtle",
      structureLock: false,
    });

    expect(notes.toLowerCase()).toContain("structure lock off");
  });

  it("returns no notes without context", () => {
    expect(buildArchitectureNotes(undefined)).toBe("");
  });
});

describe("generateRedesignWithHuggingFace", () => {
  const input = {
    imageBase64: PNG_BASE64,
    mimeType: "image/png",
    prompt: "Redesign this living room.",
    context: {
      styleLabel: "Scandinavian",
      modeLabel: "Full Redesign",
      intensityLabel: "Balanced",
      structureLock: true,
    },
  };

  it("returns a data URL, the model name and the notes", async () => {
    const client = pngClient();

    const image = await generateRedesignWithHuggingFace(input, { client });

    expect(image.dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(image.base64.length).toBeGreaterThan(0);
    expect(image.mimeType).toBe("image/png");
    expect(image.model).toBe(DEFAULT_HF_IMAGE_MODEL);
    expect(image.usedFallback).toBe(false);
    expect(image.notes).toContain("Scandinavian");
  });

  it("sends the prompt and 'auto' provider policy to the SDK", async () => {
    const client = pngClient();

    await generateRedesignWithHuggingFace(input, { client });

    expect(client.imageToImage).toHaveBeenCalledWith(
      expect.objectContaining({
        model: DEFAULT_HF_IMAGE_MODEL,
        provider: "auto",
        parameters: { prompt: input.prompt },
        inputs: expect.any(Blob),
      }),
      expect.objectContaining({ retry_on_error: false }),
    );
  });

  it("refuses to run without a token", async () => {
    setEnv({ [ENV.hfToken]: "" });

    await expect(
      generateRedesignWithHuggingFace(input, { client: pngClient() }),
    ).rejects.toMatchObject({ code: "AI_NOT_CONFIGURED" });
  });

  it("retries once with the fallback model when the primary is a 404", async () => {
    const client: ImageToImageClient = {
      imageToImage: vi.fn(async ({ model }) => {
        if (model === DEFAULT_HF_IMAGE_MODEL) throw httpError(404, "Not found");

        return new Blob([Buffer.from(PNG_BASE64, "base64")], { type: "image/png" });
      }),
    };

    const image = await generateRedesignWithHuggingFace(input, { client });

    expect(image.model).toBe(FALLBACK_HF_IMAGE_MODEL);
    expect(image.usedFallback).toBe(true);
    expect(client.imageToImage).toHaveBeenCalledTimes(2);
  });

  it("retries when the primary is temporarily unavailable (503)", async () => {
    const client: ImageToImageClient = {
      imageToImage: vi.fn(async ({ model }) => {
        if (model === DEFAULT_HF_IMAGE_MODEL) {
          throw httpError(503, "Model is currently loading");
        }

        return new Blob([Buffer.from(PNG_BASE64, "base64")], { type: "image/png" });
      }),
    };

    const image = await generateRedesignWithHuggingFace(input, { client });

    expect(image.usedFallback).toBe(true);
    expect(image.model).toBe(FALLBACK_HF_IMAGE_MODEL);
  });

  it("never retries an auth or billing failure", async () => {
    for (const status of [401, 402, 429]) {
      const client: ImageToImageClient = {
        imageToImage: vi.fn(async () => {
          throw httpError(status, status === 402 ? "payment required" : "nope");
        }),
      };

      await expect(generateRedesignWithHuggingFace(input, { client })).rejects.toMatchObject({
        code: expect.stringMatching(/AI_NOT_CONFIGURED|BILLING_DISABLED|RATE_LIMITED/),
      });

      // One attempt only: repeating a credential or quota failure cannot help.
      expect(client.imageToImage).toHaveBeenCalledTimes(1);
    }
  });

  it("does not retry the fallback model with itself", async () => {
    setEnv({ [ENV.hfModel]: FALLBACK_HF_IMAGE_MODEL });

    const client: ImageToImageClient = {
      imageToImage: vi.fn(async () => {
        throw httpError(404, "Not found");
      }),
    };

    await expect(generateRedesignWithHuggingFace(input, { client })).rejects.toMatchObject({
      code: "MODEL_NOT_FOUND",
    });

    expect(client.imageToImage).toHaveBeenCalledTimes(1);
  });

  it("skips the fallback when less than 5 s of budget is left", async () => {
    // Clock: the first attempt starts, then jumps close to the deadline.
    let clock = 0;
    const now = (): number => clock;

    const client: ImageToImageClient = {
      imageToImage: vi.fn(async () => {
        clock = GENERATION_TIMEOUT_MS - 3_000;
        throw httpError(404, "Not found");
      }),
    };

    await expect(
      generateRedesignWithHuggingFace(input, { client, now }),
    ).rejects.toMatchObject({ code: "MODEL_NOT_FOUND" });

    expect(client.imageToImage).toHaveBeenCalledTimes(1);
  });

  it("reports NO_IMAGE_RETURNED for an empty response", async () => {
    const client: ImageToImageClient = {
      imageToImage: vi.fn(async () => new Blob([], { type: "image/png" })),
    };

    await expect(generateRedesignWithHuggingFace(input, { client })).rejects.toMatchObject({
      code: "NO_IMAGE_RETURNED",
    });
  });

  it("times out through the shared deadline instead of hanging", async () => {
    vi.useFakeTimers();

    try {
      const client: ImageToImageClient = {
        imageToImage: vi.fn(
          ({}, options) =>
            new Promise<Blob>((_, reject) => {
              options?.signal?.addEventListener("abort", () => {
                reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
              });
            }),
        ),
      };

      const promise = generateRedesignWithHuggingFace(input, { client });
      const assertion = expect(promise).rejects.toMatchObject({ code: "TIMEOUT" });

      await vi.advanceTimersByTimeAsync(GENERATION_TIMEOUT_MS + 10);
      await assertion;

      expect(client.imageToImage).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("logs a warning when it has to use the fallback", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const client: ImageToImageClient = {
      imageToImage: vi.fn(async ({ model }) => {
        if (model === DEFAULT_HF_IMAGE_MODEL) throw httpError(404, "Not found");

        return new Blob([Buffer.from(PNG_BASE64, "base64")], { type: "image/png" });
      }),
    };

    await generateRedesignWithHuggingFace(input, { client });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(FALLBACK_HF_IMAGE_MODEL);
  });
});
