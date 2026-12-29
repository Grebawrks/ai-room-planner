import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_IMAGE_MODEL,
  FALLBACK_IMAGE_MODEL,
  detectVertexMode,
  getGeminiConfig,
  isGeminiConfigured,
  LEGACY_MODEL_ALIASES,
  normaliseModelName,
  resolveBackendMode,
  resolveModelName,
  VERTEX_KEY_PREFIX,
} from "./config";

/**
 * Tests for the Gemini configuration guard.
 *
 * Two behaviours matter most:
 *  - `AQ.` keys must switch the backend to Vertex Express automatically, because
 *    they cannot authenticate against AI Studio at all;
 *  - a legacy model id must be normalised so an existing `.env.local` keeps
 *    working without manual editing.
 */

const ENV_KEY = "GEMINI_API_KEY";
const ENV_MODEL = "GEMINI_IMAGE_MODEL";
const ENV_VERTEX = "GEMINI_USE_VERTEX";
/**
 * Phase 5C added a second provider. These tests describe the Gemini half only,
 * so the provider selector is pinned to `gemini` and the Hugging Face token is
 * cleared: otherwise a machine with HF_TOKEN exported would make `auto` choose
 * Hugging Face and change every expectation here.
 */
const ENV_PROVIDER = "AI_PROVIDER";
const ENV_HF_TOKEN = "HF_TOKEN";

const original = {
  key: process.env[ENV_KEY],
  model: process.env[ENV_MODEL],
  vertex: process.env[ENV_VERTEX],
  provider: process.env[ENV_PROVIDER],
  hfToken: process.env[ENV_HF_TOKEN],
};

function setEnv(values: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

beforeEach(() => {
  setEnv({ [ENV_PROVIDER]: "gemini", [ENV_HF_TOKEN]: undefined });
});

afterEach(() => {
  setEnv({
    [ENV_KEY]: original.key,
    [ENV_MODEL]: original.model,
    [ENV_VERTEX]: original.vertex,
    [ENV_PROVIDER]: original.provider,
    [ENV_HF_TOKEN]: original.hfToken,
  });
});

/** A well-formed Vertex Express Mode key. */
const VERTEX_KEY = `${VERTEX_KEY_PREFIX}${"x".repeat(40)}`;
/** A well-formed AI Studio key. */
const STUDIO_KEY = `AIza${"y".repeat(35)}`;

describe("normaliseModelName", () => {
  it("maps the legacy nano-banana id to the current model", () => {
    expect(normaliseModelName("gemini-nano-banana-3")).toBe(DEFAULT_IMAGE_MODEL);
  });

  it("keeps a valid model untouched", () => {
    expect(normaliseModelName("gemini-2.5-flash-image")).toBe("gemini-2.5-flash-image");
  });

  it("falls back to the default for an empty or missing value", () => {
    expect(normaliseModelName(undefined)).toBe(DEFAULT_IMAGE_MODEL);
    expect(normaliseModelName("")).toBe(DEFAULT_IMAGE_MODEL);
    expect(normaliseModelName("   ")).toBe(DEFAULT_IMAGE_MODEL);
  });

  it("trims whitespace", () => {
    expect(normaliseModelName("  gemini-3.1-flash-image  ")).toBe(
      "gemini-3.1-flash-image",
    );
  });

  it("documents the legacy alias in one table", () => {
    expect(LEGACY_MODEL_ALIASES["gemini-nano-banana-3"]).toBe(DEFAULT_IMAGE_MODEL);
  });
});

describe("detectVertexMode", () => {
  it("treats an AQ. key as Vertex Express", () => {
    expect(detectVertexMode(VERTEX_KEY, undefined)).toBe(true);
  });

  it("treats an AIza key as AI Studio by default", () => {
    expect(detectVertexMode(STUDIO_KEY, undefined)).toBe(false);
  });

  it("honours an explicit true flag for an AI Studio-looking key", () => {
    expect(detectVertexMode(STUDIO_KEY, "true")).toBe(true);
    expect(detectVertexMode(STUDIO_KEY, "TRUE")).toBe(true);
  });

  it("lets the AQ. prefix win even when the flag says false", () => {
    // A Vertex key cannot authenticate against AI Studio, so the prefix is
    // authoritative; otherwise the user gets a confusing auth failure.
    expect(detectVertexMode(VERTEX_KEY, "false")).toBe(true);
  });

  it("ignores non-true flag values", () => {
    expect(detectVertexMode(STUDIO_KEY, "1")).toBe(false);
    expect(detectVertexMode(STUDIO_KEY, "yes")).toBe(false);
  });
});

describe("getGeminiConfig", () => {
  it("returns null when the key is missing", () => {
    setEnv({ [ENV_KEY]: undefined, [ENV_MODEL]: undefined, [ENV_VERTEX]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("returns null for an empty key", () => {
    setEnv({ [ENV_KEY]: "", [ENV_MODEL]: undefined, [ENV_VERTEX]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("returns null for the placeholder from the example file", () => {
    setEnv({ [ENV_KEY]: "your-key-here", [ENV_MODEL]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("returns null for a key too short to be real", () => {
    setEnv({ [ENV_KEY]: "short", [ENV_MODEL]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("detects Vertex Express mode and reports it", () => {
    setEnv({ [ENV_KEY]: VERTEX_KEY, [ENV_MODEL]: undefined, [ENV_VERTEX]: undefined });

    const config = getGeminiConfig();

    expect(config).not.toBeNull();
    expect(config?.useVertex).toBe(true);
    expect(config?.mode).toBe("vertex-express");
    expect(config?.model).toBe(DEFAULT_IMAGE_MODEL);
  });

  it("reports AI Studio mode for a standard key", () => {
    setEnv({ [ENV_KEY]: STUDIO_KEY, [ENV_MODEL]: undefined, [ENV_VERTEX]: undefined });

    expect(getGeminiConfig()?.mode).toBe("ai-studio");
  });

  it("normalises the legacy model name from the environment", () => {
    setEnv({ [ENV_KEY]: VERTEX_KEY, [ENV_MODEL]: "gemini-nano-banana-3" });

    expect(getGeminiConfig()?.model).toBe(DEFAULT_IMAGE_MODEL);
  });

  it("honours an explicit model override", () => {
    setEnv({ [ENV_KEY]: VERTEX_KEY, [ENV_MODEL]: "gemini-2.5-flash-image" });

    expect(getGeminiConfig()?.model).toBe("gemini-2.5-flash-image");
  });

  it("trims the key", () => {
    setEnv({ [ENV_KEY]: `  ${VERTEX_KEY}  `, [ENV_MODEL]: undefined });

    expect(getGeminiConfig()?.apiKey).toBe(VERTEX_KEY);
  });
});

describe("isGeminiConfigured", () => {
  it("is false without a key", () => {
    setEnv({ [ENV_KEY]: undefined });
    expect(isGeminiConfigured()).toBe(false);
  });

  it("is true with a usable key", () => {
    setEnv({ [ENV_KEY]: VERTEX_KEY });
    expect(isGeminiConfigured()).toBe(true);
  });
});

describe("resolveModelName", () => {
  it("reports the default when nothing is configured", () => {
    setEnv({ [ENV_KEY]: undefined, [ENV_MODEL]: undefined });
    expect(resolveModelName()).toBe(DEFAULT_IMAGE_MODEL);
  });

  it("reports the normalised configured model", () => {
    setEnv({ [ENV_KEY]: VERTEX_KEY, [ENV_MODEL]: "gemini-nano-banana-3" });
    expect(resolveModelName()).toBe(DEFAULT_IMAGE_MODEL);
  });
});

describe("resolveBackendMode", () => {
  it("reports vertex-express for an AQ. key", () => {
    setEnv({ [ENV_KEY]: VERTEX_KEY, [ENV_VERTEX]: undefined });
    expect(resolveBackendMode()).toBe("vertex-express");
  });

  it("reports ai-studio for a standard key", () => {
    setEnv({ [ENV_KEY]: STUDIO_KEY, [ENV_VERTEX]: undefined });
    expect(resolveBackendMode()).toBe("ai-studio");
  });

  it("still reports the mode a key would resolve to when unconfigured", () => {
    setEnv({ [ENV_KEY]: undefined, [ENV_VERTEX]: undefined });
    expect(resolveBackendMode()).toBe("ai-studio");
  });
});

describe("model constants", () => {
  it("uses the verified Vertex Express models", () => {
    expect(DEFAULT_IMAGE_MODEL).toBe("gemini-3.1-flash-image");
    expect(FALLBACK_IMAGE_MODEL).toBe("gemini-2.5-flash-image");
  });
});
