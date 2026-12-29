import "server-only";

import { setDefaultResultOrder } from "node:dns";
import * as tls from "node:tls";

import { AiGenerationError } from "./aiError";
import {
  DEFAULT_HF_IMAGE_MODEL,
  DEFAULT_HF_SPACE_FALLBACK,
  DEFAULT_HF_SPACE_PRIMARY,
  FALLBACK_HF_IMAGE_MODEL,
  HF_SPACE_FALLBACK_MIN_REMAINING_MS,
  getHuggingFaceConfig,
  resolveHfSpaceTimeoutMs,
  type HuggingFaceConfig,
} from "./config";
import type { GenerateRedesignInput, GeneratedImage, ImageEditContext } from "./generatedImage";

/**
 * Hugging Face provider — free ZeroGPU Gradio Spaces.
 *
 * ## Why it no longer uses `@huggingface/inference`
 *
 * Phase 5C called the Inference Providers router. That router routes these two
 * editors to `fal-ai`, which answers **HTTP 402** unless the account has a card
 * on file — the exact blocker this feature exists to avoid. The public ZeroGPU
 * Gradio Spaces run the same weights for free with nothing but an access token,
 * so Phase 5D talks to the Spaces' own HTTP API instead.
 *
 * ## The three-step Space protocol
 *
 * 1. `POST {space}/gradio_api/upload` — multipart upload of the room photo;
 *    the response carries the server-side path of the stored file.
 * 2. `POST {space}/gradio_api/call/infer` — the actual inference request; it
 *    returns an `event_id` immediately, because a ZeroGPU render can queue.
 * 3. `GET  {space}/gradio_api/call/infer/{event_id}` — a Server-Sent Events
 *    stream that ends with `event: complete` (the generated file) or
 *    `event: error` (quota, queue, safety).
 *
 * The generated image is then downloaded from the Space with the same bearer
 * token and returned as a `data:` URL.
 *
 * ## Failure policy
 *
 * A ZeroGPU Space can be busy, out of GPU quota for the day, or asleep. Only the
 * *primary* Space is retried — once — with the fallback Space, and only while at
 * least 15 s of the budget remain. Auth and payload errors are never retried:
 * they fail identically on the second Space.
 *
 * ## Budget
 *
 * `resolveHfSpaceTimeoutMs()` returns 90 s on a normal Node host and 55 s when
 * `VERCEL=1`, because a Vercel Hobby function is cut off at 60 s. See `config.ts`.
 */

/*
 * Windows + Node 26 + an `hf.space` hostname resets the connection during the
 * TLS handshake: the resolver hands back an IPv6 address that the Space edge
 * refuses, and Node's default TLS cap negotiates a version the edge drops.
 *
 * Both are fixed at module scope, before any request leaves this file, so the
 * behaviour is identical for `next dev`, `next build` and the tests, without
 * asking the developer to set `NODE_OPTIONS` by hand.
 */
setDefaultResultOrder("ipv4first");

/*
 * `tls.DEFAULT_MAX_VERSION` is declared readonly by `@types/node` because
 * changing it is unusual, but Node honours the assignment at runtime and it is
 * the documented way to cap the negotiated version process-wide.
 *
 * The cap is applied **only on Windows**, because that is the only platform the
 * handshake needs it on: a Linux host such as a Vercel function negotiates
 * TLS 1.3 with the Space edge correctly, and lowering the default there would
 * throw away a working configuration for no benefit.
 *
 * Two further guards keep the write safe:
 *  - under Vitest the `node:tls` namespace is a frozen ES module namespace, so
 *    assigning throws;
 *  - in a runtime that forbids the change we must still start and serve, because
 *    this is a workaround, not a correctness requirement.
 */
if (process.platform === "win32") {
  try {
    (tls as unknown as { DEFAULT_MAX_VERSION: string }).DEFAULT_MAX_VERSION = "TLSv1.2";
  } catch {
    // Frozen namespace (test runner) or a runtime that rejects the cap: the
    // ipv4first ordering above is the part that matters most, so continue.
  }
}

/** Minimal `fetch` surface, so tests can inject a fake without a network call. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface HuggingFaceDeps {
  /** Injected fetch; defaults to the global one. */
  fetchImpl?: FetchLike;
  /** Injected clock; defaults to `Date.now`. */
  now?: () => number;
}

/** One Gradio Space plus the exact `data` array its `/infer` endpoint expects. */
export interface GradioSpace {
  /** Label shown on the render card and in the status pill. */
  label: string;
  /** Base URL, without a trailing slash. */
  baseUrl: string;
  /** Build the ordered `data` array for `/gradio_api/call/infer`. */
  buildData: (filePath: string, prompt: string) => unknown[];
}

/** Gradio's own file reference, as the Space expects it inside `data`. */
function fileData(filePath: string): { path: string; meta: { _type: "gradio.FileData" } } {
  return { path: filePath, meta: { _type: "gradio.FileData" } };
}

/**
 * The two confirmed Spaces.
 *
 * Parameter lists were verified live against each Space, so they are data rather
 * than something computed: an extra or missing positional argument silently
 * changes what the Space renders.
 */
export function resolveSpaces(config: HuggingFaceConfig): { primary: GradioSpace; fallback: GradioSpace } {
  return {
    primary: {
      label: config.model.length > 0 ? config.model : DEFAULT_HF_IMAGE_MODEL,
      baseUrl: config.spacePrimary,
      // [image, prompt, seed, randomize_seed, guidance_scale, steps]
      buildData: (filePath, prompt) => [fileData(filePath), prompt, 0, true, 2.5, 28],
    },
    fallback: {
      label: FALLBACK_HF_IMAGE_MODEL,
      baseUrl: config.spaceFallback,
      // [image, prompt, seed, randomize_seed, guidance_scale, steps, keep_aspect]
      buildData: (filePath, prompt) => [fileData(filePath), prompt, 0, true, 4, 28, true],
    },
  };
}

/** Strip a `data:image/png;base64,` prefix if the caller included one. */
export function stripDataUrlPrefix(value: string): string {
  const commaIndex = value.indexOf(",");

  if (value.startsWith("data:") && commaIndex !== -1) {
    return value.slice(commaIndex + 1);
  }

  return value;
}

/** Decode base64 into a `Blob` the Space can receive as an upload. */
export function base64ToBlob(base64: string, mimeType: string): Blob {
  const bytes = Buffer.from(base64, "base64");

  // Copy into a plain ArrayBuffer: a Node Buffer is a view into a shared pool,
  // and a Blob should not retain that whole pool.
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);

  return new Blob([buffer], { type: mimeType });
}

/** Pick a file extension from the mime type, so Gradio stores a sane name. */
function extensionFor(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    default:
      return "png";
  }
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

  return `${context.styleLabel} · ${context.modeLabel} · ${context.intensityLabel} intensity. ${lock} Edited from your photo on a free Hugging Face ZeroGPU Space.`;
}

/** Read a short, human-readable body excerpt for logs and `detail`. */
async function readBodyHint(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.trim().slice(0, 300);
  } catch {
    return "";
  }
}

/**
 * Map an HTTP failure from a Space to a typed provider error.
 *
 * Exported so the mapping is unit-tested without a network call.
 */
export function mapSpaceHttpError(
  status: number,
  body: string,
  stage: "upload" | "call" | "stream" | "download",
): AiGenerationError {
  const detail = `${stage} ${status}: ${body}`.trim().slice(0, 600);

  if (status === 401 || status === 403) {
    return new AiGenerationError(
      "The Hugging Face token was rejected by the Space. Check HF_TOKEN in .env.local.",
      "AI_NOT_CONFIGURED",
      detail,
    );
  }

  if (status === 402) {
    return new AiGenerationError(
      "The Hugging Face Space asked for billing details. Pick another Space with HF_SPACE_PRIMARY, or set AI_PROVIDER=gemini.",
      "BILLING_DISABLED",
      detail,
    );
  }

  if (status === 429) {
    return new AiGenerationError(
      "The free ZeroGPU quota is used up for now. Wait a few minutes and try again.",
      "RATE_LIMITED",
      detail,
      undefined,
      120,
    );
  }

  if (status === 503) {
    return new AiGenerationError(
      "The Space is starting up or queued. Try again in a minute.",
      "PROVIDER_BUSY",
      detail,
      undefined,
      30,
    );
  }

  if (status === 404) {
    return new AiGenerationError(
      "The Space endpoint was not found. It may have been renamed or paused.",
      "MODEL_NOT_FOUND",
      detail,
    );
  }

  if (status === 400 || status === 413 || status === 422) {
    return new AiGenerationError(
      "The Space rejected the request. Try a smaller or clearer photo.",
      "INVALID_PAYLOAD",
      detail,
    );
  }

  return new AiGenerationError(
    "The Hugging Face Space request failed. Check the server log for the exact error.",
    "UPSTREAM_ERROR",
    detail,
  );
}

/**
 * Map the message of an SSE `error` event.
 *
 * ZeroGPU reports quota and queue problems inside the stream, not as HTTP
 * statuses, so this is the only place those two are distinguished. Order matters:
 * a quota message often also mentions the queue.
 */
export function mapSpaceEventError(message: string): AiGenerationError {
  const detail = message.trim().slice(0, 600) || "unknown Space error";
  const lower = detail.toLowerCase();

  if (
    lower.includes("quota") ||
    lower.includes("exceeded your gpu") ||
    lower.includes("gpu task") ||
    lower.includes("out of gpu") ||
    lower.includes("free tier limit")
  ) {
    return new AiGenerationError(
      "The free ZeroGPU quota for this Space is used up. Wait a few minutes, or switch AI_PROVIDER to gemini.",
      "RATE_LIMITED",
      detail,
      undefined,
      120,
    );
  }

  if (
    lower.includes("nsfw") ||
    lower.includes("safety") ||
    lower.includes("flagged") ||
    lower.includes("blocked")
  ) {
    return new AiGenerationError(
      "The Space blocked this image. Try a different photo or a softer redesign.",
      "SAFETY_BLOCKED",
      detail,
    );
  }

  if (
    lower.includes("queue") ||
    lower.includes("busy") ||
    lower.includes("is full") ||
    lower.includes("too many") ||
    lower.includes("concurrent") ||
    lower.includes("try again later")
  ) {
    return new AiGenerationError(
      "The Space is busy right now. Try again in a minute.",
      "PROVIDER_BUSY",
      detail,
      undefined,
      30,
    );
  }

  if (
    lower.includes("invalid") ||
    lower.includes("unsupported") ||
    lower.includes("expected") ||
    lower.includes("too large") ||
    lower.includes("could not process")
  ) {
    return new AiGenerationError(
      "The Space could not process this request. Try a smaller or clearer photo.",
      "INVALID_PAYLOAD",
      detail,
    );
  }

  return new AiGenerationError(
    "The Space returned an error while rendering. Check the server log for the exact message.",
    "UPSTREAM_ERROR",
    detail,
  );
}

/** Map a transport failure (abort, DNS, TLS reset) to a typed error. */
export function mapTransportError(cause: unknown, timedOut: boolean): AiGenerationError {
  if (cause instanceof AiGenerationError) return cause;

  if (timedOut) {
    return new AiGenerationError(
      "The Space took too long to render. Try again, or use a smaller photo.",
      "TIMEOUT",
      `deadline reached after ${resolveHfSpaceTimeoutMs()}ms`,
      cause,
    );
  }

  const message = cause instanceof Error ? cause.message : String(cause ?? "unknown error");

  return new AiGenerationError(
    "Could not reach the Hugging Face Space. Check the server log; a VPN or firewall can block hf.space.",
    "UPSTREAM_ERROR",
    message.slice(0, 600),
    cause,
  );
}

/** One parsed Server-Sent Event. */
export interface SseFrame {
  event: string;
  data: string;
}

/**
 * Parse a single SSE frame (the text between two blank lines).
 *
 * Returns `null` for comment/heartbeat frames, which Gradio sends as a bare
 * `:` line while the GPU is still warming up.
 */
export function parseSseFrame(raw: string): SseFrame | null {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");

  let event = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.length === 0 || line.startsWith(":")) continue;

    if (line.startsWith("event:")) {
      event = line.slice("event:".length).trim();
      continue;
    }

    if (line.startsWith("data:")) {
      // A single optional space after the colon is part of the SSE grammar.
      dataLines.push(line.slice("data:".length).replace(/^ /, ""));
    }
  }

  if (dataLines.length === 0) return null;

  return { event, data: dataLines.join("\n") };
}

/** Outcome of reading the event stream to its terminal frame. */
export type SseOutcome =
  | { kind: "complete"; data: unknown }
  | { kind: "error"; message: string };

/**
 * Read the SSE stream until it ends or reports `complete` / `error`.
 *
 * Chunk boundaries do not respect frame boundaries, so the decoder buffer is
 * only split on blank lines and the remainder is carried to the next chunk.
 */
export async function readSseStream(response: Response): Promise<SseOutcome> {
  const body = response.body;

  if (body === null) {
    throw new AiGenerationError(
      "The Space returned an empty event stream.",
      "UPSTREAM_ERROR",
      "response.body was null",
    );
  }

  const reader = body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";

  const drain = (): SseOutcome | null => {
    let boundary = buffer.replace(/\r\n/g, "\n").indexOf("\n\n");
    let normalised = buffer.replace(/\r\n/g, "\n");

    while (boundary !== -1) {
      const frameText = normalised.slice(0, boundary);
      normalised = normalised.slice(boundary + 2);
      buffer = normalised;

      const frame = parseSseFrame(frameText);

      if (frame !== null) {
        if (frame.event === "complete") {
          return { kind: "complete", data: parseSsePayload(frame.data) };
        }

        if (frame.event === "error") {
          return { kind: "error", message: readSseErrorMessage(frame.data) };
        }
      }

      boundary = normalised.indexOf("\n\n");
    }

    buffer = normalised;
    return null;
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const outcome = drain();

      if (outcome !== null) {
        await reader.cancel().catch(() => undefined);
        return outcome;
      }
    }

    buffer += decoder.decode();

    // A final frame may arrive without the trailing blank line.
    const tail = parseSseFrame(buffer);

    if (tail !== null) {
      if (tail.event === "complete") {
        return { kind: "complete", data: parseSsePayload(tail.data) };
      }

      if (tail.event === "error") {
        return { kind: "error", message: readSseErrorMessage(tail.data) };
      }
    }

    return {
      kind: "error",
      message: "the event stream closed before the render completed (the Space may have timed out or restarted)",
    };
  } finally {
    reader.releaseLock();
  }
}

/** Parse a `complete` payload, tolerating a plain string. */
function parseSsePayload(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

/** Pull a readable message out of an `error` payload. */
function readSseErrorMessage(raw: string): string {
  const parsed = parseSsePayload(raw);

  if (typeof parsed === "string") return parsed;

  if (typeof parsed === "object" && parsed !== null) {
    const record = parsed as { error?: unknown; message?: unknown; detail?: unknown };

    for (const candidate of [record.error, record.message, record.detail]) {
      if (typeof candidate === "string" && candidate.trim().length > 0) return candidate;
    }

    try {
      return JSON.stringify(parsed).slice(0, 600);
    } catch {
      return "unknown Space error";
    }
  }

  return raw.slice(0, 600);
}

/**
 * Pull the generated file out of a `complete` payload.
 *
 * Gradio returns `[{ path, url, ... }]`; older builds omit `url`, in which case
 * the file is served from the Space's own file route.
 */
export function extractRenderedFile(
  payload: unknown,
  baseUrl: string,
): { url: string; mimeType?: string } | null {
  const entry = Array.isArray(payload) ? payload[0] : payload;

  if (typeof entry === "string" && entry.length > 0) {
    // A bare string is a stored server path, not a URL: Gradio serves it from
    // its own file route. A value that is already a URL, or already names that
    // route, is used as-is so a proxy deployment keeps working.
    if (/^https?:\/\//i.test(entry) || entry.startsWith("/gradio_api/")) {
      return { url: toAbsoluteUrl(entry, baseUrl) };
    }

    return { url: `${baseUrl}/gradio_api/file=${entry}` };
  }

  if (typeof entry !== "object" || entry === null) return null;

  const record = entry as { url?: unknown; path?: unknown; mime_type?: unknown };

  if (typeof record.url === "string" && record.url.length > 0) {
    return {
      url: toAbsoluteUrl(record.url, baseUrl),
      ...(typeof record.mime_type === "string" ? { mimeType: record.mime_type } : {}),
    };
  }

  if (typeof record.path === "string" && record.path.length > 0) {
    return {
      url: `${baseUrl}/gradio_api/file=${record.path}`,
      ...(typeof record.mime_type === "string" ? { mimeType: record.mime_type } : {}),
    };
  }

  return null;
}

/** Resolve a Space-relative file URL against the Space base URL. */
function toAbsoluteUrl(value: string, baseUrl: string): string {
  if (/^https?:\/\//i.test(value)) return value;

  const path = value.startsWith("/") ? value : `/${value}`;

  return `${baseUrl}${path}`;
}

/** Read the mime type from a response, ignoring parameters like `charset`. */
function mimeTypeOf(response: Response, fallback: string): string {
  const raw = response.headers.get("content-type") ?? "";
  const value = raw.split(";")[0]?.trim().toLowerCase() ?? "";

  return value.startsWith("image/") ? value : fallback;
}

/**
 * True when the primary Space failed in a way the fallback Space might survive.
 *
 * Auth and payload failures are excluded because they are properties of the
 * request, not of the Space. Timeouts are excluded because there is no budget
 * left to spend on a second render.
 */
export function shouldTryFallbackSpace(error: AiGenerationError): boolean {
  switch (error.code) {
    case "MODEL_NOT_FOUND":
    case "PROVIDER_BUSY":
    case "RATE_LIMITED":
    case "UPSTREAM_ERROR":
    case "NO_IMAGE_RETURNED":
      return true;
    default:
      return false;
  }
}

/** Build a `FormData` body with the photo under Gradio's `files` field. */
function buildUploadForm(blob: Blob, fileName: string): FormData {
  const form = new FormData();
  // A filename is required: Gradio names the stored file after it.
  form.append("files", blob, fileName);

  return form;
}

/**
 * Run one Space render: upload, call, stream, download.
 *
 * Every step shares one `AbortSignal`, so a single deadline covers the whole
 * protocol rather than each hop separately.
 */
async function renderOnSpace(
  space: GradioSpace,
  config: HuggingFaceConfig,
  input: GenerateRedesignInput,
  deadline: number,
  now: () => number,
  fetchImpl: FetchLike,
  usedFallback: boolean,
): Promise<GeneratedImage> {
  const remainingMs = deadline - now();

  if (remainingMs <= 1_000) {
    throw new AiGenerationError(
      "The Space took too long to render. Try again, or use a smaller photo.",
      "TIMEOUT",
      "no time budget left before the Space attempt started",
    );
  }

  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, remainingMs);

  const authHeaders = { Authorization: `Bearer ${config.token}` };

  try {
    // --- Step A: upload the room photo -------------------------------------
    const blob = base64ToBlob(stripDataUrlPrefix(input.imageBase64), input.mimeType);
    const uploadResponse = await fetchImpl(`${space.baseUrl}/gradio_api/upload`, {
      method: "POST",
      headers: authHeaders,
      body: buildUploadForm(blob, `room.${extensionFor(input.mimeType)}`),
      signal: controller.signal,
    });

    if (!uploadResponse.ok) {
      throw mapSpaceHttpError(
        uploadResponse.status,
        await readBodyHint(uploadResponse),
        "upload",
      );
    }

    const uploadedPath = readUploadedPath(await uploadResponse.json());

    if (uploadedPath === null) {
      throw new AiGenerationError(
        "The Space did not accept the photo upload.",
        "UPSTREAM_ERROR",
        "upload response contained no file path",
      );
    }

    // --- Step B: start the inference ---------------------------------------
    const callResponse = await fetchImpl(`${space.baseUrl}/gradio_api/call/infer`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ data: space.buildData(uploadedPath, input.prompt) }),
      signal: controller.signal,
    });

    if (!callResponse.ok) {
      throw mapSpaceHttpError(
        callResponse.status,
        await readBodyHint(callResponse),
        "call",
      );
    }

    const eventId = readEventId(await callResponse.json());

    if (eventId === null) {
      throw new AiGenerationError(
        "The Space did not return an event id.",
        "UPSTREAM_ERROR",
        "call response contained no event_id",
      );
    }

    // --- Step C: stream the result -----------------------------------------
    const streamResponse = await fetchImpl(
      `${space.baseUrl}/gradio_api/call/infer/${encodeURIComponent(eventId)}`,
      {
        method: "GET",
        headers: { ...authHeaders, Accept: "text/event-stream" },
        signal: controller.signal,
      },
    );

    if (!streamResponse.ok) {
      throw mapSpaceHttpError(
        streamResponse.status,
        await readBodyHint(streamResponse),
        "stream",
      );
    }

    const outcome = await readSseStream(streamResponse);

    if (outcome.kind === "error") {
      throw mapSpaceEventError(outcome.message);
    }

    const file = extractRenderedFile(outcome.data, space.baseUrl);

    if (file === null) {
      throw new AiGenerationError(
        "The Space finished without returning an image.",
        "NO_IMAGE_RETURNED",
        String(JSON.stringify(outcome.data)).slice(0, 300),
      );
    }

    // --- Download the rendered image ---------------------------------------
    const imageResponse = await fetchImpl(file.url, {
      method: "GET",
      headers: authHeaders,
      signal: controller.signal,
    });

    if (!imageResponse.ok) {
      throw mapSpaceHttpError(
        imageResponse.status,
        await readBodyHint(imageResponse),
        "download",
      );
    }

    const buffer = await imageResponse.arrayBuffer();

    if (buffer.byteLength === 0) {
      throw new AiGenerationError(
        "The Space returned an empty image.",
        "NO_IMAGE_RETURNED",
        `download of ${file.url} was 0 bytes`,
      );
    }

    const base64 = Buffer.from(buffer).toString("base64");
    const mimeType = mimeTypeOf(imageResponse, file.mimeType ?? "image/png");

    return {
      dataUrl: `data:${mimeType};base64,${base64}`,
      base64,
      mimeType,
      notes: buildArchitectureNotes(input.context),
      model: space.label,
      usedFallback,
    };
  } catch (cause) {
    throw mapTransportError(cause, timedOut);
  } finally {
    clearTimeout(timer);
  }
}

/** Read `paths[0]` from Gradio's upload response, tolerating a bare array. */
function readUploadedPath(payload: unknown): string | null {
  if (Array.isArray(payload)) {
    const first = payload[0];
    return typeof first === "string" && first.length > 0 ? first : null;
  }

  if (typeof payload === "object" && payload !== null) {
    const record = payload as { paths?: unknown; files?: unknown };
    const list = Array.isArray(record.paths) ? record.paths : record.files;

    if (Array.isArray(list)) {
      const first = list[0];
      return typeof first === "string" && first.length > 0 ? first : null;
    }
  }

  return null;
}

/** Read `event_id` from the call response. */
function readEventId(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) return null;

  const record = payload as { event_id?: unknown };
  const value = record.event_id;

  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Generate a redesigned room image on a free ZeroGPU Space.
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
  const fetchImpl: FetchLike = deps.fetchImpl ?? ((url, init) => fetch(url, init));

  // 90 s on a normal Node host, 55 s inside a Vercel function: the platform kills
  // a Hobby invocation at 60 s and answers with HTML, so the provider must give
  // up first to return its own typed TIMEOUT JSON.
  const deadline = now() + resolveHfSpaceTimeoutMs();
  const spaces = resolveSpaces(config);

  try {
    return await renderOnSpace(
      spaces.primary,
      config,
      input,
      deadline,
      now,
      fetchImpl,
      false,
    );
  } catch (cause) {
    const primaryError = mapTransportError(cause, false);

    const canFallback =
      spaces.primary.baseUrl !== spaces.fallback.baseUrl &&
      shouldTryFallbackSpace(primaryError) &&
      deadline - now() > HF_SPACE_FALLBACK_MIN_REMAINING_MS;

    if (!canFallback) throw primaryError;

    console.warn(
      `[ai] space "${spaces.primary.baseUrl}" failed code=${primaryError.code}; retrying once on "${spaces.primary.baseUrl === spaces.fallback.baseUrl ? "same" : spaces.fallback.baseUrl}"`,
      primaryError.detail ?? "",
    );

    try {
      return await renderOnSpace(
        spaces.fallback,
        config,
        input,
        deadline,
        now,
        fetchImpl,
        true,
      );
    } catch (fallbackCause) {
      const fallbackError = mapTransportError(fallbackCause, false);

      throw new AiGenerationError(
        `Neither the primary nor the fallback Space could render this room right now.`,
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

/** Exposed for the status pill and tests: the default Space pair. */
export const DEFAULT_SPACES = {
  primary: DEFAULT_HF_SPACE_PRIMARY,
  fallback: DEFAULT_HF_SPACE_FALLBACK,
} as const;
