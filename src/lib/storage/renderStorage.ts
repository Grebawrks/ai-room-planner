"use client";

import type { GeneratedRender } from "@/types/studio";

/**
 * Render persistence helpers shared by the local and cloud backends.
 *
 * Generated images are big: a raw Gemini render is comfortably over 1 MB as a
 * data URL, and `localStorage` allows roughly 5 MB per origin. Storing them
 * verbatim would break saving after two or three generations, so every render
 * is downscaled before it is persisted.
 *
 * The full-resolution image stays in session state for instant before/after
 * comparison; only the compressed copy is written to storage.
 */

/** Longest edge of a stored render, in pixels. */
export const RENDER_STORAGE_MAX_EDGE_PX = 1280;

/** JPEG quality for stored renders. */
export const RENDER_STORAGE_QUALITY = 0.82;

/** Maximum renders kept per project, matching the SQL constraint. */
export const MAX_STORED_RENDERS = 10;

/** Approximate decoded size of a data URL, in bytes. */
export function dataUrlBytes(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex === -1) return dataUrl.length;

  const base64Length = dataUrl.length - commaIndex - 1;
  return Math.floor((base64Length * 3) / 4);
}

/**
 * Downscale a data URL for storage.
 *
 * Runs only in the browser (it needs a canvas). Returns the original string when
 * the image cannot be decoded, so a failure here degrades to "larger file"
 * rather than "lost render".
 */
export async function compressRender(
  dataUrl: string,
  maxEdge: number = RENDER_STORAGE_MAX_EDGE_PX,
  quality: number = RENDER_STORAGE_QUALITY,
): Promise<string> {
  if (typeof document === "undefined") return dataUrl;

  const image = await loadImage(dataUrl).catch(() => null);
  if (image === null) return dataUrl;

  const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = longestEdge > maxEdge ? maxEdge / longestEdge : 1;

  if (scale === 1 && dataUrlBytes(dataUrl) < 400_000) {
    return dataUrl;
  }

  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) return dataUrl;

  context.drawImage(image, 0, 0, width, height);

  return canvas.toDataURL("image/jpeg", quality);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The render could not be decoded."));
    image.src = src;
  });
}

/** Compress a batch of renders and keep only the newest `MAX_STORED_RENDERS`. */
export async function prepareRendersForStorage(
  renders: readonly GeneratedRender[],
): Promise<GeneratedRender[]> {
  const newest = renders.slice(0, MAX_STORED_RENDERS);

  return Promise.all(
    newest.map(async (render) => ({
      ...render,
      dataUrl: await compressRender(render.dataUrl),
    })),
  );
}

/** Per-project storage key for the local backend. */
export function renderStorageKey(projectId: string): string {
  return `ai-room-planner:renders:${projectId}`;
}

/** True when a persisted render still looks like a usable image data URL. */
export function isUsableRender(render: GeneratedRender): boolean {
  return (
    typeof render.id === "string" &&
    typeof render.dataUrl === "string" &&
    render.dataUrl.startsWith("data:image/")
  );
}

/** Drop malformed entries from a value read back from storage. */
export function sanitizeRenders(value: unknown): GeneratedRender[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((entry): entry is GeneratedRender => {
      if (typeof entry !== "object" || entry === null) return false;
      return isUsableRender(entry as GeneratedRender);
    })
    .slice(0, MAX_STORED_RENDERS);
}
