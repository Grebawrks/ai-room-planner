import { existsSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { INTERIOR_STYLES } from "./interiorStyles";
import {
  HERO_AFTER,
  HERO_BEFORE,
  SAMPLE_ROOMS,
} from "./sampleRooms";

/**
 * Guards the Phase 5B photography contract.
 *
 * The homepage and the Studio both claim to show real interiors. A typo in a
 * `/samples/...` path would not fail the build — it would silently render a
 * broken image, which is the one failure this redesign cannot afford. These
 * tests check the data *and* the files on disk, so a missing download is caught
 * by `npm test` rather than by a visitor.
 */

const PUBLIC_DIR = path.join(process.cwd(), "public");

/** Resolve a leading-slash public path to its absolute location. */
function publicFile(src: string): string {
  return path.join(PUBLIC_DIR, src.replace(/^\//, ""));
}

/** Assert a path is a local public asset that exists and has real bytes. */
function expectLocalPhoto(src: string): void {
  expect(src.startsWith("/")).toBe(true);
  expect(src).not.toMatch(/^https?:\/\//);

  const file = publicFile(src);

  expect(existsSync(file), `missing public asset: ${src}`).toBe(true);
  // A 0-byte or HTML-error placeholder would pass `existsSync`.
  expect(statSync(file).size, `suspiciously small asset: ${src}`).toBeGreaterThan(20_000);
}

describe("sample room photography", () => {
  it("ships three presets", () => {
    expect(SAMPLE_ROOMS).toHaveLength(3);
  });

  it("uses local before/after photographs, never SVGs", () => {
    for (const room of SAMPLE_ROOMS) {
      expectLocalPhoto(room.beforeSrc);
      expectLocalPhoto(room.afterSrc);

      // A data URL here means the cartoon generator came back.
      expect(room.beforeSrc.startsWith("data:")).toBe(false);
      expect(room.afterSrc.startsWith("data:")).toBe(false);
      expect(room.beforeSrc.endsWith(".svg")).toBe(false);
      expect(room.afterSrc.endsWith(".svg")).toBe(false);
    }
  });

  it("gives every photograph real alt text", () => {
    for (const room of SAMPLE_ROOMS) {
      expect(room.beforeAlt.length).toBeGreaterThan(15);
      expect(room.afterAlt.length).toBeGreaterThan(15);
    }
  });

  it("keeps a unique id per preset", () => {
    const ids = SAMPLE_ROOMS.map((room) => room.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("provides usably measured rooms", () => {
    for (const room of SAMPLE_ROOMS) {
      expect(room.widthM).toBeGreaterThan(1);
      expect(room.lengthM).toBeGreaterThan(1);
      expect(room.ceilingHeightM).toBeGreaterThan(2);
      expect(room.windows).toBeGreaterThanOrEqual(0);
    }
  });

  it("points the hero at two distinct local photos", () => {
    expectLocalPhoto(HERO_BEFORE);
    expectLocalPhoto(HERO_AFTER);
    expect(HERO_BEFORE).not.toBe(HERO_AFTER);
  });
});

describe("style photography", () => {
  it("covers all seven styles", () => {
    expect(INTERIOR_STYLES).toHaveLength(7);
  });

  it("gives every style a local photo and alt text", () => {
    for (const style of INTERIOR_STYLES) {
      expect(style.previewSrc.startsWith("/styles/"), `${style.id} path`).toBe(true);
      expect(style.previewAlt.length, `${style.id} alt`).toBeGreaterThan(15);

      expectLocalPhoto(style.previewSrc);
    }
  });

  it("never reuses a photo across two styles", () => {
    const sources = INTERIOR_STYLES.map((style) => style.previewSrc);
    expect(new Set(sources).size).toBe(sources.length);
  });
});
