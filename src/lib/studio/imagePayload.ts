"use client";

/**
 * Client-side image handling for the Studio.
 *
 * Two jobs:
 *  1. Turn whatever the canvas is showing (uploaded photo or built-in sample SVG)
 *     into a payload `/api/generate` accepts.
 *  2. Save a render as a PNG file.
 *
 * The sample rooms ship as SVG data URLs because that keeps them offline-safe and
 * pixel-identical to their "before" counterpart. The API only accepts raster
 * formats, so SVGs are rasterised here before they are sent.
 */

export interface ApiImagePayload {
  imageBase64: string;
  mimeType: string;
}

/** Longest edge sent to the model. Larger inputs cost time without adding detail. */
const MAX_SEND_EDGE_PX = 1536;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be decoded."));
    image.src = src;
  });
}

function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex === -1 || !dataUrl.startsWith("data:")) return null;

  const header = dataUrl.slice(5, commaIndex);
  const base64 = dataUrl.slice(commaIndex + 1);
  const mimeType = header.split(";")[0] || "image/png";

  return { mimeType, base64 };
}

/** Rasterise any image (including SVG) onto a canvas and return a PNG data URL. */
async function rasterise(dataUrl: string): Promise<string> {
  const image = await loadImage(dataUrl);

  const longestEdge = Math.max(image.naturalWidth || 1200, image.naturalHeight || 800);
  const scale = longestEdge > MAX_SEND_EDGE_PX ? MAX_SEND_EDGE_PX / longestEdge : 1;

  const width = Math.max(1, Math.round((image.naturalWidth || 1200) * scale));
  const height = Math.max(1, Math.round((image.naturalHeight || 800) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not prepare the image.");

  context.drawImage(image, 0, 0, width, height);

  return canvas.toDataURL("image/png");
}

const RASTER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Build the payload for `/api/generate`.
 *
 * Raster images are sent as-is when they are small enough; everything else
 * (notably the SVG samples) is rasterised first.
 */
export async function toApiImagePayload(dataUrl: string): Promise<ApiImagePayload> {
  const parts = splitDataUrl(dataUrl);

  if (parts === null) {
    // A plain URL (object URL or path): draw it through the canvas anyway.
    const png = await rasterise(dataUrl);
    const pngParts = splitDataUrl(png);
    if (pngParts === null) throw new Error("The image could not be prepared.");
    return { imageBase64: pngParts.base64, mimeType: pngParts.mimeType };
  }

  if (RASTER_MIME_TYPES.includes(parts.mimeType)) {
    return { imageBase64: parts.base64, mimeType: parts.mimeType };
  }

  const png = await rasterise(dataUrl);
  const pngParts = splitDataUrl(png);

  if (pngParts === null) throw new Error("The image could not be prepared.");

  return { imageBase64: pngParts.base64, mimeType: pngParts.mimeType };
}

/** Trigger a browser download for a data URL. */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Friendly copy for every error code the API can return. */
export function describeAiError(code: string, fallback: string): string {
  switch (code) {
    case "AI_NOT_CONFIGURED":
      return "AI generation is not configured. Add HF_TOKEN (free) or GEMINI_API_KEY to .env.local, restart the dev server, then reload this page.";
    case "BILLING_DISABLED":
      return "Your Hugging Face account has no free inference credits left for this model. Wait for the monthly reset, choose another HF_IMAGE_MODEL, or switch AI_PROVIDER to gemini.";
    case "QUOTA_EXCEEDED":
      return "The AI quota for this key is used up. Wait a few minutes or check your plan with the provider.";
    case "PROVIDER_BUSY":
      return "The image model is busy or still loading. Wait a minute and try again.";
    case "SAFETY_BLOCKED":
      return "The model blocked this result. Try a different photo, a softer intensity, or another mode.";
    case "RATE_LIMITED":
      return "You have generated a lot in a short time. Wait a few minutes and try again.";
    case "TIMEOUT":
      return "The model took too long. Try again, or use a smaller photo.";
    case "NO_IMAGE_RETURNED":
      return "The model returned no image. Try again with a clearer, well-lit photo.";
    case "INVALID_PAYLOAD":
      return fallback;
    default:
      return fallback;
  }
}
