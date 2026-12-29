/**
 * Studio-level types for AI redesign.
 *
 * Kept separate from `architecture.ts`, which describes a room. These describe
 * a *generation request* and its result, so the AI layer can evolve without
 * disturbing the architecture model that Supabase stores.
 */

export const REDESIGN_MODE_IDS = [
  "full-redesign",
  "virtual-staging",
  "materials-paint",
  "declutter",
] as const;

export type RedesignMode = (typeof REDESIGN_MODE_IDS)[number];

export const INTENSITY_IDS = ["subtle", "balanced", "bold"] as const;

export type StructureIntensity = (typeof INTENSITY_IDS)[number];

/** A single generated redesign. */
export interface GeneratedRender {
  id: string;
  /** `data:image/...;base64,...` — self-contained so it survives a reload. */
  dataUrl: string;
  mimeType: string;
  mode: RedesignMode;
  intensity: StructureIntensity;
  structureLock: boolean;
  styleId: string;
  /** Short design notes returned alongside the image. */
  notes: string;
  /** Model that produced it, for the technical footer. */
  model: string;
  /** ISO-8601 timestamp. */
  createdAt: string;
}

/** What the client sends to `/api/generate`. */
export interface GenerateRequest {
  /** Base64 data URL of the room photo (no data: prefix expected on the wire). */
  imageBase64: string;
  mimeType: string;
  mode: RedesignMode;
  intensity: StructureIntensity;
  structureLock: boolean;
  styleId: string;
  /** Full project content, so the prompt can use dimensions and constraints. */
  project: unknown;
}

/** Machine-readable failure reasons returned by the API. */
export const AI_ERROR_CODES = [
  "AI_NOT_CONFIGURED",
  "INVALID_PAYLOAD",
  "RATE_LIMITED",
  "TIMEOUT",
  "SAFETY_BLOCKED",
  "QUOTA_EXCEEDED",
  "UPSTREAM_ERROR",
  "NO_IMAGE_RETURNED",
  /** Internal only: triggers the model fallback, never returned to the client. */
  "MODEL_NOT_FOUND",
] as const;

export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

/** Successful generation response. */
export interface GenerateSuccess {
  ok: true;
  render: GeneratedRender;
}

/** Failed generation response. */
export interface GenerateFailure {
  ok: false;
  code: AiErrorCode;
  error: string;
  /** Optional retry hint in seconds, for rate limits. */
  retryAfterSeconds?: number;
  /**
   * Raw provider message, included only in development so a billing, quota or
   * model error can be diagnosed instead of guessed at.
   */
  detail?: string;
}

export type GenerateResponse = GenerateSuccess | GenerateFailure;

/** Which Google backend the configured key belongs to. */
export type AiBackendMode = "vertex-express" | "ai-studio";

/** Response of `GET /api/ai/status`. */
export interface AiStatus {
  configured: boolean;
  model: string;
  mode: AiBackendMode;
}
