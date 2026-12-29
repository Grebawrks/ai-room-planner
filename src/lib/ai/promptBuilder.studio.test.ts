import { describe, expect, it } from "vitest";

import { createEmptyProjectContent, type RoomProjectContent } from "@/types/architecture";

import {
  buildPromptPayload,
  buildStudioSection,
  renderStudioSection,
  STRUCTURE_LOCK_RULE,
} from "./promptBuilder";

/**
 * Tests for the Studio additions to the prompt builder: redesign mode,
 * intensity and the structure-lock rule.
 *
 * These run entirely offline; the builder is a pure function.
 */

function content(): RoomProjectContent {
  return {
    ...createEmptyProjectContent(),
    name: "Living room",
    dimensions: { widthM: 4.2, lengthM: 5.4, ceilingHeightM: 2.7 },
    openings: { doors: 1, windows: 3 },
    naturalLight: "high",
    style: {
      ...createEmptyProjectContent().style,
      styleId: "scandinavian",
    },
  };
}

const BASE_OPTIONS = {
  mode: "full-redesign" as const,
  intensity: "balanced" as const,
  structureLock: true,
};

describe("buildPromptPayload without studio options", () => {
  it("omits the studio section so stored payloads stay small", () => {
    const payload = buildPromptPayload(content());

    expect(payload.studio).toBeUndefined();
    expect(payload.promptText).not.toContain("STRUCTURE LOCK");
  });
});

describe("buildPromptPayload with studio options", () => {
  it("includes the studio section", () => {
    const payload = buildPromptPayload(content(), BASE_OPTIONS);

    expect(payload.studio).toBeDefined();
    expect(payload.studio?.mode).toBe("full-redesign");
    expect(payload.studio?.intensity).toBe("balanced");
    expect(payload.studio?.structureLock).toBe(true);
  });

  it("carries the mode instruction for each mode", () => {
    for (const mode of [
      "full-redesign",
      "virtual-staging",
      "materials-paint",
      "declutter",
    ] as const) {
      const payload = buildPromptPayload(content(), { ...BASE_OPTIONS, mode });

      expect(payload.studio?.modeInstruction.length).toBeGreaterThan(20);
      expect(payload.promptText).toContain("TASK");
    }
  });

  it("carries the intensity instruction for each level", () => {
    for (const intensity of ["subtle", "balanced", "bold"] as const) {
      const payload = buildPromptPayload(content(), { ...BASE_OPTIONS, intensity });

      expect(payload.studio?.intensityInstruction.length).toBeGreaterThan(20);
      expect(payload.promptText).toContain("INTENSITY");
    }
  });

  it("applies the structure lock rule when enabled", () => {
    const payload = buildPromptPayload(content(), BASE_OPTIONS);

    expect(payload.studio?.structureLockRule).toBe(STRUCTURE_LOCK_RULE);
    expect(payload.promptText).toContain(STRUCTURE_LOCK_RULE);
    expect(payload.promptText).toContain("preserve the exact architecture");
  });

  it("omits the structure lock rule when disabled", () => {
    const payload = buildPromptPayload(content(), {
      ...BASE_OPTIONS,
      structureLock: false,
    });

    expect(payload.studio?.structureLockRule).toBeNull();
    expect(payload.promptText).not.toContain(STRUCTURE_LOCK_RULE);
  });

  it("still includes the room measurements and style", () => {
    const payload = buildPromptPayload(content(), BASE_OPTIONS);

    expect(payload.promptText).toContain("4.2 m");
    expect(payload.promptText).toContain("5.4 m");
    expect(payload.promptText).toContain("scandinavian");
  });
});

describe("buildStudioSection", () => {
  it("resolves mode and intensity labels", () => {
    const section = buildStudioSection({
      mode: "virtual-staging",
      intensity: "bold",
      structureLock: true,
    });

    expect(section.modeLabel).toBe("Virtual Staging");
    expect(section.intensityLabel).toBe("Bold");
  });

  it("always asks to preserve the architecture", () => {
    const section = buildStudioSection(BASE_OPTIONS);

    expect(section.preserveInstruction.length).toBeGreaterThan(20);
    expect(section.preserveInstruction.toLowerCase()).toContain("same camera");
  });
});

describe("renderStudioSection", () => {
  it("renders task, intensity and preserve lines in order", () => {
    const text = renderStudioSection(buildStudioSection(BASE_OPTIONS));

    const taskIndex = text.indexOf("TASK");
    const intensityIndex = text.indexOf("INTENSITY");
    const lockIndex = text.indexOf("STRUCTURE LOCK");

    expect(taskIndex).toBeGreaterThanOrEqual(0);
    expect(intensityIndex).toBeGreaterThan(taskIndex);
    expect(lockIndex).toBeGreaterThan(intensityIndex);
  });

  it("is deterministic", () => {
    const first = renderStudioSection(buildStudioSection(BASE_OPTIONS));
    const second = renderStudioSection(buildStudioSection(BASE_OPTIONS));

    expect(first).toBe(second);
  });
});

describe("STRUCTURE_LOCK_RULE", () => {
  it("mentions every element that must not change", () => {
    const rule = STRUCTURE_LOCK_RULE.toLowerCase();

    expect(rule).toContain("walls");
    expect(rule).toContain("windows");
    expect(rule).toContain("doors");
    expect(rule).toContain("ceiling");
    expect(rule).toContain("camera");
    expect(rule).toContain("perspective");
  });
});
