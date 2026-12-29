import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AiGenerationError } from "./aiError";
import {
  DEFAULT_HF_IMAGE_MODEL,
  DEFAULT_HF_SPACE_FALLBACK,
  DEFAULT_HF_SPACE_PRIMARY,
  FALLBACK_HF_IMAGE_MODEL,
  HF_SPACE_TIMEOUT_MS,
} from "./config";
import {
  base64ToBlob,
  buildArchitectureNotes,
  extractRenderedFile,
  generateRedesignWithHuggingFace,
  mapSpaceEventError,
  mapSpaceHttpError,
  parseSseFrame,
  readSseStream,
  resolveSpaces,
  shouldTryFallbackSpace,
  stripDataUrlPrefix,
  type FetchLike,
  type GradioSpace,
} from "./huggingfaceImageProvider";

/**
 * Tests for the Phase 5D ZeroGPU Space provider.
 *
 * Nothing here touches the network: `fetch` is injected and every response is
 * built in-process, including the Server-Sent Events stream. The behaviour worth
 * pinning down is the protocol shape (upload → call → stream → download), the
 * error mapping (quota vs queue vs auth), and the fallback rules.
 */

const ENV = {
  hfToken: "HF_TOKEN",
  hfModel: "HF_IMAGE_MODEL",
  provider: "AI_PROVIDER",
  spacePrimary: "HF_SPACE_PRIMARY",
  spaceFallback: "HF_SPACE_FALLBACK",
} as const;

const original = Object.fromEntries(
  Object.values(ENV).map((key) => [key, process.env[key]]),
) as Record<string, string | undefined>;

const HF_TOKEN = `hf_${"a".repeat(34)}`;

/** A 1x1 PNG, enough to exercise the base64 → blob → base64 round trip. */
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const PNG_BYTES = Buffer.from(PNG_BASE64, "base64");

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
    [ENV.spacePrimary]: undefined,
    [ENV.spaceFallback]: undefined,
  });
});

afterEach(() => {
  setEnv(original);
  vi.restoreAllMocks();
});

/** Build an SSE response body from raw frames. */
function sseResponse(body: string, status = 200): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(body));
      controller.close();
    },
  });

  return new Response(stream, {
    status,
    headers: { "content-type": "text/event-stream" },
  });
}

/** A `complete` frame carrying a rendered file, as Gradio sends it. */
function completeFrame(path = "/tmp/gradio/abc/result.png", url?: string): string {
  const payload = [{ path, ...(url ? { url } : {}) }];

  return `event: complete\ndata: ${JSON.stringify(payload)}\n\n`;
}

/** A JSON response helper. */
function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** An image download response. */
function imageResponse(bytes: Uint8Array = new Uint8Array(PNG_BYTES)): Response {
  // `Response` accepts a BufferSource whose backing store is a plain
  // ArrayBuffer; a Uint8Array over a Node Buffer pool is not that, so copy.
  const body = new Uint8Array(bytes).buffer as ArrayBuffer;

  return new Response(body, {
    status: 200,
    headers: { "content-type": "image/png" },
  });
}

/**
 * A scripted `fetch` that answers the four Space hops in order.
 *
 * The recorded calls let a test assert the protocol shape without inspecting
 * implementation details.
 */
function scriptedFetch(
  handlers: {
    upload?: () => Response | Promise<Response>;
    call?: () => Response | Promise<Response>;
    stream?: () => Response | Promise<Response>;
    download?: () => Response | Promise<Response>;
  } = {},
): { fetchImpl: FetchLike; calls: string[] } {
  const calls: string[] = [];

  const fetchImpl: FetchLike = async (url) => {
    calls.push(url);

    if (url.endsWith("/gradio_api/upload")) {
      return handlers.upload?.() ?? jsonResponse({ paths: ["/tmp/gradio/uploaded-room.png"] });
    }

    if (url.endsWith("/gradio_api/call/infer")) {
      return handlers.call?.() ?? jsonResponse({ event_id: "event-123" });
    }

    if (url.includes("/gradio_api/call/infer/")) {
      return handlers.stream?.() ?? sseResponse(completeFrame());
    }

    return handlers.download?.() ?? imageResponse();
  };

  return { fetchImpl, calls };
}

const INPUT = {
  imageBase64: PNG_BASE64,
  mimeType: "image/png",
  prompt: "Redesign this living room into a Scandinavian interior. Keep walls.",
  context: {
    styleLabel: "Scandinavian",
    modeLabel: "Full Redesign",
    intensityLabel: "Balanced",
    structureLock: true,
  },
};

describe("resolveSpaces", () => {
  it("uses the confirmed parameter lists for both Spaces", () => {
    const spaces = resolveSpaces({
      token: HF_TOKEN,
      model: DEFAULT_HF_IMAGE_MODEL,
      spacePrimary: DEFAULT_HF_SPACE_PRIMARY,
      spaceFallback: DEFAULT_HF_SPACE_FALLBACK,
    });

    // Primary: [image, prompt, seed, randomize_seed, guidance_scale, steps]
    expect(spaces.primary.buildData("/tmp/a.png", "p")).toHaveLength(6);
    expect(spaces.primary.buildData("/tmp/a.png", "p")).toEqual([
      { path: "/tmp/a.png", meta: { _type: "gradio.FileData" } },
      "p",
      0,
      true,
      2.5,
      28,
    ]);

    // Fallback adds keep_aspect as a seventh argument.
    expect(spaces.fallback.buildData("/tmp/a.png", "p")).toEqual([
      { path: "/tmp/a.png", meta: { _type: "gradio.FileData" } },
      "p",
      0,
      true,
      4,
      28,
      true,
    ]);
  });

  it("labels the Spaces for the render card", () => {
    const spaces = resolveSpaces({
      token: HF_TOKEN,
      model: DEFAULT_HF_IMAGE_MODEL,
      spacePrimary: DEFAULT_HF_SPACE_PRIMARY,
      spaceFallback: DEFAULT_HF_SPACE_FALLBACK,
    });

    expect(spaces.primary.label).toBe(DEFAULT_HF_IMAGE_MODEL);
    expect(spaces.fallback.label).toBe(FALLBACK_HF_IMAGE_MODEL);
  });
});

describe("parseSseFrame", () => {
  it("parses an event and its data", () => {
    expect(parseSseFrame('event: complete\ndata: [{"path":"/a.png"}]')).toEqual({
      event: "complete",
      data: '[{"path":"/a.png"}]',
    });
  });

  it("joins multiple data lines", () => {
    expect(parseSseFrame("data: one\ndata: two")).toEqual({
      event: "message",
      data: "one\ntwo",
    });
  });

  it("ignores heartbeat comment frames", () => {
    expect(parseSseFrame(": keep-alive")).toBeNull();
  });

  it("accepts CRLF line endings", () => {
    expect(parseSseFrame("event: error\r\ndata: boom")).toEqual({
      event: "error",
      data: "boom",
    });
  });
});

describe("readSseStream", () => {
  it("returns the parsed complete payload", async () => {
    const outcome = await readSseStream(sseResponse(completeFrame()));

    expect(outcome.kind).toBe("complete");

    if (outcome.kind === "complete") {
      expect(Array.isArray(outcome.data)).toBe(true);
    }
  });

  it("keeps reading past progress events", async () => {
    const body = `event: generating\ndata: null\n\n${completeFrame()}`;

    const outcome = await readSseStream(sseResponse(body));

    expect(outcome.kind).toBe("complete");
  });

  it("reports an error event with its message", async () => {
    const body = `event: error\ndata: "You have exceeded your GPU quota"\n\n`;

    const outcome = await readSseStream(sseResponse(body));

    expect(outcome).toEqual({
      kind: "error",
      message: "You have exceeded your GPU quota",
    });
  });

  it("reports a stream that closes without a terminal event", async () => {
    const outcome = await readSseStream(sseResponse("event: queued\ndata: null\n\n"));

    expect(outcome.kind).toBe("error");
  });
});

describe("extractRenderedFile", () => {
  it("prefers the absolute url", () => {
    expect(
      extractRenderedFile([{ path: "/a.png", url: "https://space.hf.space/x.png" }], "https://space.hf.space"),
    ).toEqual({ url: "https://space.hf.space/x.png" });
  });

  it("builds the Space file route from a path", () => {
    expect(extractRenderedFile([{ path: "/a.png" }], "https://space.hf.space")).toEqual({
      url: "https://space.hf.space/gradio_api/file=/a.png",
    });
  });

  it("resolves a relative url against the Space", () => {
    expect(extractRenderedFile([{ url: "/gradio_api/file=/a.png" }], "https://s.hf.space")).toEqual(
      { url: "https://s.hf.space/gradio_api/file=/a.png" },
    );
  });

  it("accepts a bare string payload", () => {
    expect(extractRenderedFile("/a.png", "https://s.hf.space")).toEqual({
      url: "https://s.hf.space/gradio_api/file=/a.png",
    });
  });

  it("returns null for an unusable payload", () => {
    expect(extractRenderedFile([], "https://s.hf.space")).toBeNull();
    expect(extractRenderedFile(null, "https://s.hf.space")).toBeNull();
    expect(extractRenderedFile([{}], "https://s.hf.space")).toBeNull();
  });
});

describe("mapSpaceHttpError", () => {
  it("maps 401 to AI_NOT_CONFIGURED", () => {
    expect(mapSpaceHttpError(401, "unauthorized", "upload").code).toBe("AI_NOT_CONFIGURED");
  });

  it("maps 402 to BILLING_DISABLED", () => {
    expect(mapSpaceHttpError(402, "payment required", "call").code).toBe("BILLING_DISABLED");
  });

  it("maps 429 to RATE_LIMITED with a retry hint", () => {
    const error = mapSpaceHttpError(429, "too many", "call");

    expect(error.code).toBe("RATE_LIMITED");
    expect(error.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("maps 503 to PROVIDER_BUSY", () => {
    expect(mapSpaceHttpError(503, "starting", "call").code).toBe("PROVIDER_BUSY");
  });

  it("maps 404 to MODEL_NOT_FOUND", () => {
    expect(mapSpaceHttpError(404, "not found", "upload").code).toBe("MODEL_NOT_FOUND");
  });

  it("maps 400 to INVALID_PAYLOAD", () => {
    expect(mapSpaceHttpError(400, "bad image", "upload").code).toBe("INVALID_PAYLOAD");
  });

  it("falls back to UPSTREAM_ERROR and keeps the stage in the detail", () => {
    const error = mapSpaceHttpError(500, "boom", "stream");

    expect(error.code).toBe("UPSTREAM_ERROR");
    expect(error.detail).toContain("stream");
  });
});

describe("mapSpaceEventError", () => {
  it("maps a GPU quota message to RATE_LIMITED", () => {
    const error = mapSpaceEventError("You have exceeded your GPU quota for this day");

    expect(error.code).toBe("RATE_LIMITED");
    expect(error.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("maps a queue message to PROVIDER_BUSY", () => {
    for (const message of [
      "The queue is full",
      "ZeroGPU is busy, try again later",
      "Too many concurrent requests",
    ]) {
      expect(mapSpaceEventError(message).code).toBe("PROVIDER_BUSY");
    }
  });

  it("maps a safety message to SAFETY_BLOCKED", () => {
    expect(mapSpaceEventError("Image was flagged as NSFW").code).toBe("SAFETY_BLOCKED");
  });

  it("maps a bad-input message to INVALID_PAYLOAD", () => {
    expect(mapSpaceEventError("Unsupported image format").code).toBe("INVALID_PAYLOAD");
  });

  it("falls back to UPSTREAM_ERROR for an unknown message", () => {
    expect(mapSpaceEventError("something odd happened").code).toBe("UPSTREAM_ERROR");
  });
});

describe("shouldTryFallbackSpace", () => {
  it("retries busy, quota, missing and generic failures", () => {
    for (const code of [
      "MODEL_NOT_FOUND",
      "PROVIDER_BUSY",
      "RATE_LIMITED",
      "UPSTREAM_ERROR",
      "NO_IMAGE_RETURNED",
    ] as const) {
      expect(shouldTryFallbackSpace(new AiGenerationError("x", code))).toBe(true);
    }
  });

  it("never retries auth, billing, payload or timeout failures", () => {
    for (const code of [
      "AI_NOT_CONFIGURED",
      "BILLING_DISABLED",
      "INVALID_PAYLOAD",
      "TIMEOUT",
      "SAFETY_BLOCKED",
    ] as const) {
      expect(shouldTryFallbackSpace(new AiGenerationError("x", code))).toBe(false);
    }
  });
});

describe("helpers", () => {
  it("strips a data URL prefix", () => {
    expect(stripDataUrlPrefix(`data:image/png;base64,${PNG_BASE64}`)).toBe(PNG_BASE64);
    expect(stripDataUrlPrefix(PNG_BASE64)).toBe(PNG_BASE64);
  });

  it("decodes base64 into the requested mime type", async () => {
    const blob = base64ToBlob(PNG_BASE64, "image/png");

    expect(blob.type).toBe("image/png");
    expect(new Uint8Array(await blob.arrayBuffer())[0]).toBe(0x89);
  });

  it("writes notes naming the style, mode and lock state", () => {
    const notes = buildArchitectureNotes(INPUT.context);

    expect(notes).toContain("Scandinavian");
    expect(notes).toContain("Full Redesign");
    expect(notes.toLowerCase()).toContain("structure lock on");
  });

  it("returns no notes without context", () => {
    expect(buildArchitectureNotes(undefined)).toBe("");
  });
});

describe("generateRedesignWithHuggingFace", () => {
  it("runs upload → call → stream → download in order", async () => {
    const { fetchImpl, calls } = scriptedFetch();

    const image = await generateRedesignWithHuggingFace(INPUT, { fetchImpl });

    expect(calls).toEqual([
      `${DEFAULT_HF_SPACE_PRIMARY}/gradio_api/upload`,
      `${DEFAULT_HF_SPACE_PRIMARY}/gradio_api/call/infer`,
      `${DEFAULT_HF_SPACE_PRIMARY}/gradio_api/call/infer/event-123`,
      `${DEFAULT_HF_SPACE_PRIMARY}/gradio_api/file=/tmp/gradio/abc/result.png`,
    ]);

    expect(image.dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(image.base64).toBe(PNG_BASE64);
    expect(image.mimeType).toBe("image/png");
    expect(image.model).toBe(DEFAULT_HF_IMAGE_MODEL);
    expect(image.usedFallback).toBe(false);
    expect(image.notes).toContain("Scandinavian");
  });

  it("sends the bearer token on every hop", async () => {
    const headers: Array<Record<string, string>> = [];

    const fetchImpl: FetchLike = async (url, init) => {
      headers.push((init?.headers ?? {}) as Record<string, string>);

      if (url.endsWith("/gradio_api/upload")) {
        return jsonResponse({ paths: ["/tmp/up.png"] });
      }
      if (url.endsWith("/gradio_api/call/infer")) return jsonResponse({ event_id: "e1" });
      if (url.includes("/gradio_api/call/infer/")) return sseResponse(completeFrame());
      return imageResponse();
    };

    await generateRedesignWithHuggingFace(INPUT, { fetchImpl });

    expect(headers).toHaveLength(4);

    for (const header of headers) {
      expect(header.Authorization).toBe(`Bearer ${HF_TOKEN}`);
    }
  });

  it("posts the Space-specific data array as JSON", async () => {
    let callBody: unknown = null;

    const fetchImpl: FetchLike = async (url, init) => {
      if (url.endsWith("/gradio_api/upload")) return jsonResponse({ paths: ["/tmp/up.png"] });

      if (url.endsWith("/gradio_api/call/infer")) {
        callBody = JSON.parse(String(init?.body));
        return jsonResponse({ event_id: "e1" });
      }

      if (url.includes("/gradio_api/call/infer/")) return sseResponse(completeFrame());

      return imageResponse();
    };

    await generateRedesignWithHuggingFace(INPUT, { fetchImpl });

    expect(callBody).toEqual({
      data: [
        { path: "/tmp/up.png", meta: { _type: "gradio.FileData" } },
        INPUT.prompt,
        0,
        true,
        2.5,
        28,
      ],
    });
  });

  it("refuses to run without a token", async () => {
    setEnv({ [ENV.hfToken]: "" });

    const { fetchImpl } = scriptedFetch();

    await expect(generateRedesignWithHuggingFace(INPUT, { fetchImpl })).rejects.toMatchObject({
      code: "AI_NOT_CONFIGURED",
    });
  });

  it("falls back to the second Space when the primary answers 503", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const calls: string[] = [];

    const fetchImpl: FetchLike = async (url) => {
      calls.push(url);

      if (url.startsWith(DEFAULT_HF_SPACE_PRIMARY)) {
        return new Response("space is starting", { status: 503 });
      }

      if (url.endsWith("/gradio_api/upload")) {
        return jsonResponse({ paths: ["/tmp/up.png"] });
      }
      if (url.endsWith("/gradio_api/call/infer")) return jsonResponse({ event_id: "e2" });
      if (url.includes("/gradio_api/call/infer/")) return sseResponse(completeFrame());

      return imageResponse();
    };

    const image = await generateRedesignWithHuggingFace(INPUT, { fetchImpl });

    expect(image.usedFallback).toBe(true);
    expect(image.model).toBe(FALLBACK_HF_IMAGE_MODEL);
    expect(calls.some((url) => url.startsWith(DEFAULT_HF_SPACE_FALLBACK))).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("falls back when the primary stream reports a quota error", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const fetchImpl: FetchLike = async (url) => {
      if (url.startsWith(DEFAULT_HF_SPACE_PRIMARY)) {
        if (url.endsWith("/gradio_api/upload")) return jsonResponse({ paths: ["/tmp/up.png"] });
        if (url.endsWith("/gradio_api/call/infer")) return jsonResponse({ event_id: "e1" });
        if (url.includes("/gradio_api/call/infer/")) {
          return sseResponse('event: error\ndata: "You have exceeded your GPU quota"\n\n');
        }
      }

      if (url.endsWith("/gradio_api/upload")) return jsonResponse({ paths: ["/tmp/up2.png"] });
      if (url.endsWith("/gradio_api/call/infer")) return jsonResponse({ event_id: "e2" });
      if (url.includes("/gradio_api/call/infer/")) return sseResponse(completeFrame());

      return imageResponse();
    };

    const image = await generateRedesignWithHuggingFace(INPUT, { fetchImpl });

    expect(image.usedFallback).toBe(true);
  });

  it("does not retry an auth failure on the second Space", async () => {
    const calls: string[] = [];

    const fetchImpl: FetchLike = async (url) => {
      calls.push(url);
      return new Response("unauthorized", { status: 401 });
    };

    await expect(generateRedesignWithHuggingFace(INPUT, { fetchImpl })).rejects.toMatchObject({
      code: "AI_NOT_CONFIGURED",
    });

    expect(calls).toHaveLength(1);
  });

  it("reports RATE_LIMITED when both Spaces are out of quota", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const fetchImpl: FetchLike = async (url) => {
      if (url.endsWith("/gradio_api/upload")) return jsonResponse({ paths: ["/tmp/up.png"] });
      if (url.endsWith("/gradio_api/call/infer")) return jsonResponse({ event_id: "e1" });
      if (url.includes("/gradio_api/call/infer/")) {
        return sseResponse('event: error\ndata: "GPU quota exceeded"\n\n');
      }

      return imageResponse();
    };

    await expect(generateRedesignWithHuggingFace(INPUT, { fetchImpl })).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
  });

  it("skips the fallback when less than 15 s of budget remain", async () => {
    let clock = 0;
    const now = (): number => clock;

    const calls: string[] = [];

    const fetchImpl: FetchLike = async (url) => {
      calls.push(url);
      // Consume almost the whole 90 s budget on the first hop.
      clock = HF_SPACE_TIMEOUT_MS - 5_000;

      return new Response("busy", { status: 503 });
    };

    await expect(
      generateRedesignWithHuggingFace(INPUT, { fetchImpl, now }),
    ).rejects.toMatchObject({ code: "PROVIDER_BUSY" });

    expect(calls).toHaveLength(1);
  });

  it("times out through the shared deadline instead of hanging", async () => {
    vi.useFakeTimers();

    try {
      const fetchImpl: FetchLike = (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
          });
        });

      const promise = generateRedesignWithHuggingFace(INPUT, { fetchImpl });
      const assertion = expect(promise).rejects.toMatchObject({ code: "TIMEOUT" });

      await vi.advanceTimersByTimeAsync(HF_SPACE_TIMEOUT_MS + 10);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports NO_IMAGE_RETURNED for an empty download", async () => {
    const { fetchImpl } = scriptedFetch({
      download: () => imageResponse(new Uint8Array(0)),
    });

    await expect(generateRedesignWithHuggingFace(INPUT, { fetchImpl })).rejects.toMatchObject({
      code: "NO_IMAGE_RETURNED",
    });
  });

  it("reports UPSTREAM_ERROR when the upload returns no path", async () => {
    const { fetchImpl } = scriptedFetch({ upload: () => jsonResponse({ paths: [] }) });

    await expect(generateRedesignWithHuggingFace(INPUT, { fetchImpl })).rejects.toMatchObject({
      code: "UPSTREAM_ERROR",
    });
  });

  it("honours HF_SPACE_PRIMARY and HF_SPACE_FALLBACK overrides", async () => {
    setEnv({
      [ENV.spacePrimary]: "custom-primary.hf.space",
      [ENV.spaceFallback]: "https://custom-fallback.hf.space/",
    });

    const calls: string[] = [];

    const fetchImpl: FetchLike = async (url) => {
      calls.push(url);

      if (url.endsWith("/gradio_api/upload")) return jsonResponse({ paths: ["/tmp/up.png"] });
      if (url.endsWith("/gradio_api/call/infer")) return jsonResponse({ event_id: "e1" });
      if (url.includes("/gradio_api/call/infer/")) return sseResponse(completeFrame());

      return imageResponse();
    };

    await generateRedesignWithHuggingFace(INPUT, { fetchImpl });

    // The bare host name gains a scheme, the trailing slash is removed.
    expect(calls[0]).toBe("https://custom-primary.hf.space/gradio_api/upload");
  });
});

/** A `GradioSpace` double, used to keep the unused-import check honest. */
const SPACE_SHAPE: GradioSpace = {
  label: "test",
  baseUrl: "https://example.hf.space",
  buildData: () => [],
};

describe("GradioSpace shape", () => {
  it("is structurally what resolveSpaces returns", () => {
    const spaces = resolveSpaces({
      token: HF_TOKEN,
      model: DEFAULT_HF_IMAGE_MODEL,
      spacePrimary: DEFAULT_HF_SPACE_PRIMARY,
      spaceFallback: DEFAULT_HF_SPACE_FALLBACK,
    });

    expect(Object.keys(spaces.primary).sort()).toEqual(Object.keys(SPACE_SHAPE).sort());
  });
});
