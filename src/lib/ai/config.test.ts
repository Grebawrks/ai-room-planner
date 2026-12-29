import { afterEach, describe, expect, it } from "vitest";

import {
  DEFAULT_IMAGE_MODEL,
  FAST_IMAGE_MODEL,
  getGeminiConfig,
  isGeminiConfigured,
  resolveModelName,
} from "./config";

/**
 * Tests for the Gemini configuration guard.
 *
 * The important property is that a missing or placeholder key returns `null`
 * instead of throwing: that is what keeps the Studio usable in local mode.
 */

const ENV_KEY = "GEMINI_API_KEY";
const ENV_MODEL = "GEMINI_IMAGE_MODEL";
const ENV_VERTEX = "GEMINI_USE_VERTEX";

const original = {
  key: process.env[ENV_KEY],
  model: process.env[ENV_MODEL],
  vertex: process.env[ENV_VERTEX],
};

function setEnv(values: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(() => {
  setEnv({
    [ENV_KEY]: original.key,
    [ENV_MODEL]: original.model,
    [ENV_VERTEX]: original.vertex,
  });
});

const VALID_KEY = "AIza" + "x".repeat(35);

describe("getGeminiConfig", () => {
  it("returns null when the key is missing", () => {
    setEnv({ [ENV_KEY]: undefined, [ENV_MODEL]: undefined, [ENV_VERTEX]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("returns null for an empty key", () => {
    setEnv({ [ENV_KEY]: "", [ENV_MODEL]: undefined, [ENV_VERTEX]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("returns null for a placeholder key from the example file", () => {
    setEnv({ [ENV_KEY]: "your-key-here", [ENV_MODEL]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("returns null for a key that is too short to be real", () => {
    setEnv({ [ENV_KEY]: "short", [ENV_MODEL]: undefined });
    expect(getGeminiConfig()).toBeNull();
  });

  it("defaults the model when it is not set", () => {
    setEnv({ [ENV_KEY]: VALID_KEY, [ENV_MODEL]: undefined, [ENV_VERTEX]: undefined });

    const config = getGeminiConfig();

    expect(config).not.toBeNull();
    expect(config?.model).toBe(DEFAULT_IMAGE_MODEL);
    expect(config?.apiKey).toBe(VALID_KEY);
    expect(config?.useVertex).toBe(false);
  });

  it("honours a custom model name", () => {
    setEnv({ [ENV_KEY]: VALID_KEY, [ENV_MODEL]: FAST_IMAGE_MODEL });

    expect(getGeminiConfig()?.model).toBe(FAST_IMAGE_MODEL);
  });

  it("trims whitespace around the key and model", () => {
    setEnv({ [ENV_KEY]: `  ${VALID_KEY}  `, [ENV_MODEL]: "  custom-model  " });

    const config = getGeminiConfig();

    expect(config?.apiKey).toBe(VALID_KEY);
    expect(config?.model).toBe("custom-model");
  });

  it("enables Vertex only for the exact string true", () => {
    setEnv({ [ENV_KEY]: VALID_KEY, [ENV_VERTEX]: "true" });
    expect(getGeminiConfig()?.useVertex).toBe(true);

    setEnv({ [ENV_KEY]: VALID_KEY, [ENV_VERTEX]: "TRUE" });
    expect(getGeminiConfig()?.useVertex).toBe(true);

    setEnv({ [ENV_KEY]: VALID_KEY, [ENV_VERTEX]: "1" });
    expect(getGeminiConfig()?.useVertex).toBe(false);

    setEnv({ [ENV_KEY]: VALID_KEY, [ENV_VERTEX]: "false" });
    expect(getGeminiConfig()?.useVertex).toBe(false);
  });
});

describe("isGeminiConfigured", () => {
  it("is false without a key", () => {
    setEnv({ [ENV_KEY]: undefined });
    expect(isGeminiConfigured()).toBe(false);
  });

  it("is true with a usable key", () => {
    setEnv({ [ENV_KEY]: VALID_KEY });
    expect(isGeminiConfigured()).toBe(true);
  });
});

describe("resolveModelName", () => {
  it("reports the default model when nothing is configured", () => {
    setEnv({ [ENV_KEY]: undefined, [ENV_MODEL]: undefined });
    expect(resolveModelName()).toBe(DEFAULT_IMAGE_MODEL);
  });

  it("reports the configured model", () => {
    setEnv({ [ENV_KEY]: VALID_KEY, [ENV_MODEL]: "some-model" });
    expect(resolveModelName()).toBe("some-model");
  });
});

describe("model constants", () => {
  it("exposes a default and a fast alternative", () => {
    expect(DEFAULT_IMAGE_MODEL).toBe("gemini-nano-banana-3");
    expect(FAST_IMAGE_MODEL).toBe("gemini-3.1-flash-lite-image");
  });
});
