import { afterEach, describe, expect, it } from "vitest";

import {
  DEFAULT_HF_IMAGE_MODEL,
  FALLBACK_HF_IMAGE_MODEL,
  GENERATION_TIMEOUT_MS,
  getHuggingFaceConfig,
  isAiConfigured,
  isHuggingFaceConfigured,
  normaliseHuggingFaceModel,
  resolveActiveProvider,
  resolveBackendMode,
  resolveModelName,
  resolveProviderId,
  resolveProviderPreference,
  VERTEX_KEY_PREFIX,
} from "./config";

/**
 * Tests for the Phase 5C provider selection.
 *
 * The single most important rule: in `auto` mode a Hugging Face token wins
 * whenever it is present, because that path is free and needs no card. Gemini
 * only serves `auto` when no usable token exists, which keeps the Phase 4 setup
 * working untouched.
 *
 * Every test sets the environment explicitly, so the developer's real
 * `.env.local` cannot influence the result.
 */

const ENV = {
  provider: "AI_PROVIDER",
  hfToken: "HF_TOKEN",
  hfModel: "HF_IMAGE_MODEL",
  geminiKey: "GEMINI_API_KEY",
  geminiModel: "GEMINI_IMAGE_MODEL",
  geminiVertex: "GEMINI_USE_VERTEX",
} as const;

const original = Object.fromEntries(
  Object.values(ENV).map((key) => [key, process.env[key]]),
) as Record<string, string | undefined>;

function setEnv(values: Partial<Record<string, string | undefined>>): void {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

/** Clear every variable this module reads, so a test starts from scratch. */
function resetEnv(): void {
  setEnv(Object.fromEntries(Object.values(ENV).map((key) => [key, undefined])));
}

afterEach(() => {
  setEnv(original);
});

/** A well-formed Hugging Face user access token. */
const HF_TOKEN = `hf_${"a".repeat(34)}`;
/** A well-formed Vertex Express Mode key. */
const VERTEX_KEY = `${VERTEX_KEY_PREFIX}${"x".repeat(40)}`;
/** A well-formed AI Studio key. */
const STUDIO_KEY = `AIza${"y".repeat(35)}`;

describe("resolveProviderPreference", () => {
  it("defaults to auto when the variable is missing", () => {
    expect(resolveProviderPreference(undefined)).toBe("auto");
  });

  it("accepts each documented value", () => {
    expect(resolveProviderPreference("auto")).toBe("auto");
    expect(resolveProviderPreference("huggingface")).toBe("huggingface");
    expect(resolveProviderPreference("gemini")).toBe("gemini");
  });

  it("is case insensitive and trims whitespace", () => {
    expect(resolveProviderPreference("  HuggingFace ")).toBe("huggingface");
    expect(resolveProviderPreference("GEMINI")).toBe("gemini");
  });

  it("degrades an unknown value to auto instead of throwing", () => {
    expect(resolveProviderPreference("openai")).toBe("auto");
    expect(resolveProviderPreference("")).toBe("auto");
  });
});

describe("normaliseHuggingFaceModel", () => {
  it("uses the documented default editor", () => {
    expect(normaliseHuggingFaceModel(undefined)).toBe("black-forest-labs/FLUX.1-Kontext-dev");
    expect(normaliseHuggingFaceModel("")).toBe(DEFAULT_HF_IMAGE_MODEL);
    expect(normaliseHuggingFaceModel("   ")).toBe(DEFAULT_HF_IMAGE_MODEL);
  });

  it("keeps an explicit model and trims it", () => {
    expect(normaliseHuggingFaceModel("  Qwen/Qwen-Image-Edit ")).toBe("Qwen/Qwen-Image-Edit");
  });
});

describe("getHuggingFaceConfig", () => {
  it("returns null without a token", () => {
    resetEnv();
    expect(getHuggingFaceConfig()).toBeNull();
  });

  it("returns null for an empty or placeholder token", () => {
    resetEnv();
    setEnv({ [ENV.hfToken]: "" });
    expect(getHuggingFaceConfig()).toBeNull();

    setEnv({ [ENV.hfToken]: "your-hf-token-here" });
    expect(getHuggingFaceConfig()).toBeNull();

    setEnv({ [ENV.hfToken]: "HF_TOKEN" });
    expect(getHuggingFaceConfig()).toBeNull();
  });

  it("returns null for a token too short to be real", () => {
    resetEnv();
    setEnv({ [ENV.hfToken]: "short" });
    expect(getHuggingFaceConfig()).toBeNull();
  });

  it("returns the token and the default model", () => {
    resetEnv();
    setEnv({ [ENV.hfToken]: `  ${HF_TOKEN}  ` });

    const config = getHuggingFaceConfig();

    expect(config?.token).toBe(HF_TOKEN);
    expect(config?.model).toBe(DEFAULT_HF_IMAGE_MODEL);
  });

  it("honours HF_IMAGE_MODEL", () => {
    resetEnv();
    setEnv({ [ENV.hfToken]: HF_TOKEN, [ENV.hfModel]: FALLBACK_HF_IMAGE_MODEL });

    expect(getHuggingFaceConfig()?.model).toBe("Qwen/Qwen-Image-Edit");
  });
});

describe("resolveActiveProvider in auto mode", () => {
  it("prefers huggingface when HF_TOKEN is set", () => {
    resetEnv();
    setEnv({ [ENV.provider]: "auto", [ENV.hfToken]: HF_TOKEN });

    const active = resolveActiveProvider();

    expect(active.provider).toBe("huggingface");
    expect(active.mode).toBe("huggingface");
    expect(active.configured).toBe(true);
    expect(active.model).toBe(DEFAULT_HF_IMAGE_MODEL);
  });

  it("prefers huggingface even when a Gemini key is also present", () => {
    resetEnv();
    setEnv({
      [ENV.provider]: "auto",
      [ENV.hfToken]: HF_TOKEN,
      [ENV.geminiKey]: VERTEX_KEY,
    });

    expect(resolveActiveProvider().provider).toBe("huggingface");
  });

  it("falls back to gemini when HF_TOKEN is missing", () => {
    resetEnv();
    setEnv({ [ENV.provider]: "auto", [ENV.geminiKey]: VERTEX_KEY });

    const active = resolveActiveProvider();

    expect(active.provider).toBe("gemini");
    expect(active.mode).toBe("vertex-express");
    expect(active.configured).toBe(true);
  });

  it("falls back to gemini when HF_TOKEN is a placeholder", () => {
    resetEnv();
    setEnv({
      [ENV.provider]: "auto",
      [ENV.hfToken]: "your-hf-token-here",
      [ENV.geminiKey]: STUDIO_KEY,
    });

    expect(resolveActiveProvider().provider).toBe("gemini");
  });

  it("selects gemini, still unconfigured, when nothing is set at all", () => {
    resetEnv();

    const active = resolveActiveProvider();

    // `auto` only prefers Hugging Face when a token exists; with neither
    // credential the documented fallback is Gemini, reported as unconfigured so
    // the pill can ask for the missing key.
    expect(active.provider).toBe("gemini");
    expect(active.configured).toBe(false);
    expect(active.mode).toBe("ai-studio");
    expect(active.model).toBe("gemini-3.1-flash-image");
  });
});

describe("resolveActiveProvider with an explicit AI_PROVIDER", () => {
  it("forces huggingface even when only Gemini is configured", () => {
    resetEnv();
    setEnv({ [ENV.provider]: "huggingface", [ENV.geminiKey]: VERTEX_KEY });

    const active = resolveActiveProvider();

    expect(active.provider).toBe("huggingface");
    // An explicit choice must not be overridden silently: reporting
    // "not configured" is what tells the user which variable is missing.
    expect(active.configured).toBe(false);
    expect(active.gemini).toBeNull();
  });

  it("forces gemini even when HF_TOKEN is set", () => {
    resetEnv();
    setEnv({
      [ENV.provider]: "gemini",
      [ENV.hfToken]: HF_TOKEN,
      [ENV.geminiKey]: STUDIO_KEY,
    });

    const active = resolveActiveProvider();

    expect(active.provider).toBe("gemini");
    expect(active.mode).toBe("ai-studio");
    expect(active.configured).toBe(true);
    expect(active.huggingface).toBeNull();
  });

  it("exposes only the selected provider's credentials", () => {
    resetEnv();
    setEnv({
      [ENV.provider]: "gemini",
      [ENV.hfToken]: HF_TOKEN,
      [ENV.geminiKey]: VERTEX_KEY,
    });

    const active = resolveActiveProvider();

    // A caller must not be handed a token for a backend that was not chosen.
    expect(active.gemini?.apiKey).toBe(VERTEX_KEY);
    expect(active.huggingface).toBeNull();
  });
});

describe("status helpers", () => {
  it("report the active provider, model and backend mode", () => {
    resetEnv();
    setEnv({ [ENV.provider]: "auto", [ENV.hfToken]: HF_TOKEN });

    expect(resolveProviderId()).toBe("huggingface");
    expect(resolveModelName()).toBe(DEFAULT_HF_IMAGE_MODEL);
    expect(resolveBackendMode()).toBe("huggingface");
    expect(isAiConfigured()).toBe(true);
    expect(isHuggingFaceConfigured()).toBe(true);
  });

  it("report the Gemini backend when that provider serves the request", () => {
    resetEnv();
    setEnv({ [ENV.provider]: "auto", [ENV.geminiKey]: VERTEX_KEY });

    expect(resolveProviderId()).toBe("gemini");
    expect(resolveModelName()).toBe("gemini-3.1-flash-image");
    expect(resolveBackendMode()).toBe("vertex-express");
  });

  it("are false when nothing is configured", () => {
    resetEnv();

    expect(isAiConfigured()).toBe(false);
    expect(isHuggingFaceConfigured()).toBe(false);
  });
});

describe("model constants", () => {
  it("document the free image-editing pair", () => {
    expect(DEFAULT_HF_IMAGE_MODEL).toBe("black-forest-labs/FLUX.1-Kontext-dev");
    expect(FALLBACK_HF_IMAGE_MODEL).toBe("Qwen/Qwen-Image-Edit");
  });

  it("keep the 60 second ceiling", () => {
    expect(GENERATION_TIMEOUT_MS).toBe(60_000);
  });
});
