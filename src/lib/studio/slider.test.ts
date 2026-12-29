import { describe, expect, it } from "vitest";

import {
  clampPercent,
  downloadFilename,
  KEYBOARD_STEP,
  percentAfterKey,
  percentFromClientX,
  resolveLayers,
} from "./slider";

/**
 * Tests for the before/after slider geometry and keyboard handling.
 * No DOM and no network: the component is a thin shell around this module.
 */

describe("clampPercent", () => {
  it("passes through values inside the range", () => {
    expect(clampPercent(0)).toBe(0);
    expect(clampPercent(50)).toBe(50);
    expect(clampPercent(100)).toBe(100);
  });

  it("clamps values outside the range", () => {
    expect(clampPercent(-20)).toBe(0);
    expect(clampPercent(140)).toBe(100);
  });

  it("falls back to the middle for non-finite input", () => {
    expect(clampPercent(Number.NaN)).toBe(50);
    expect(clampPercent(Number.POSITIVE_INFINITY)).toBe(50);
  });
});

describe("percentFromClientX", () => {
  const rect = { left: 100, width: 400 };

  it("maps the left edge to 0", () => {
    expect(percentFromClientX(100, rect)).toBe(0);
  });

  it("maps the midpoint to 50", () => {
    expect(percentFromClientX(300, rect)).toBe(50);
  });

  it("maps the right edge to 100", () => {
    expect(percentFromClientX(500, rect)).toBe(100);
  });

  it("clamps positions outside the track", () => {
    expect(percentFromClientX(0, rect)).toBe(0);
    expect(percentFromClientX(900, rect)).toBe(100);
  });

  it("returns the fallback when the track has no width", () => {
    expect(percentFromClientX(300, { left: 0, width: 0 })).toBe(50);
    expect(percentFromClientX(300, { left: 0, width: 0 }, 25)).toBe(25);
  });

  it("returns the fallback for a non-finite pointer position", () => {
    expect(percentFromClientX(Number.NaN, rect)).toBe(50);
  });
});

describe("percentAfterKey", () => {
  it("moves by the default step on arrows", () => {
    expect(percentAfterKey(50, "ArrowLeft")).toBe(50 - KEYBOARD_STEP);
    expect(percentAfterKey(50, "ArrowRight")).toBe(50 + KEYBOARD_STEP);
    expect(percentAfterKey(50, "ArrowUp")).toBe(50 + KEYBOARD_STEP);
    expect(percentAfterKey(50, "ArrowDown")).toBe(50 - KEYBOARD_STEP);
  });

  it("accepts a custom step", () => {
    expect(percentAfterKey(50, "ArrowRight", 1)).toBe(51);
  });

  it("does not wrap past the ends", () => {
    expect(percentAfterKey(0, "ArrowLeft")).toBe(0);
    expect(percentAfterKey(100, "ArrowRight")).toBe(100);
  });

  it("jumps to the extremes with Home and End", () => {
    expect(percentAfterKey(50, "Home")).toBe(0);
    expect(percentAfterKey(50, "End")).toBe(100);
  });

  it("returns null for unhandled keys", () => {
    expect(percentAfterKey(50, "Enter")).toBeNull();
    expect(percentAfterKey(50, "a")).toBeNull();
  });
});

describe("resolveLayers", () => {
  it("clips the after image at the handle in split mode", () => {
    const layers = resolveLayers("split", 35);

    expect(layers.afterClipPercent).toBe(35);
    expect(layers.showBefore).toBe(true);
    expect(layers.showHandle).toBe(true);
  });

  it("shows only the before image in before mode", () => {
    const layers = resolveLayers("before", 70);

    expect(layers.afterClipPercent).toBe(0);
    expect(layers.showBefore).toBe(true);
    expect(layers.showHandle).toBe(false);
  });

  it("shows only the after image in after mode", () => {
    const layers = resolveLayers("after", 20);

    expect(layers.afterClipPercent).toBe(100);
    expect(layers.showBefore).toBe(false);
    expect(layers.showHandle).toBe(false);
  });

  it("clamps the percent it is given", () => {
    expect(resolveLayers("split", 250).afterClipPercent).toBe(100);
  });
});

describe("downloadFilename", () => {
  it("slugifies a label", () => {
    expect(downloadFilename("Living Room · Scandinavian")).toBe(
      "living-room-scandinavian.png",
    );
  });

  it("falls back for an empty label", () => {
    expect(downloadFilename("")).toBe("render.png");
    expect(downloadFilename("!!!")).toBe("render.png");
  });

  it("honours a custom extension", () => {
    expect(downloadFilename("render", "jpg")).toBe("render.jpg");
  });
});
