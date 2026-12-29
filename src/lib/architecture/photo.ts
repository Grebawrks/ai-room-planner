import type { RoomPhoto } from "@/types/architecture";

/**
 * Client-side image handling for the designer's photo step.
 *
 * Uploads are validated in the browser and downscaled before being stored, so a
 * 10 MB phone photo does not blow the localStorage quota in `projectsStorage`.
 * Nothing here talks to a server: Phase 3 will upload the original file.
 */

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

/** Longest edge of the stored preview, in pixels. */
export const MAX_PREVIEW_EDGE_PX = 1280;

/** JPEG quality for the stored preview. */
const PREVIEW_QUALITY = 0.82;

export type PhotoValidationResult =
  | { ok: true }
  | { ok: false; message: string };

/** Format a byte count for display, e.g. `2.4 MB`. */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;

  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;

  return `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * Check a file before doing any heavy work.
 *
 * Type is checked against both `file.type` and the extension, because some
 * browsers report an empty MIME type for files dragged from certain locations.
 */
export function validateImageFile(file: File): PhotoValidationResult {
  const name = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext));

  const mime = file.type.toLowerCase();
  const hasAllowedMime =
    mime.length === 0 ||
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);

  if (!hasAllowedExtension && !hasAllowedMime) {
    return {
      ok: false,
      message: "Unsupported file type. Use JPG, JPEG, PNG or WEBP.",
    };
  }

  if (file.size === 0) {
    return { ok: false, message: "That file is empty." };
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      ok: false,
      message: `That file is ${formatFileSize(file.size)}. The maximum is ${formatFileSize(
        MAX_IMAGE_SIZE_BYTES,
      )}.`,
    };
  }

  return { ok: true };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the image."));
      }
    };

    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be decoded."));
    image.src = src;
  });
}

/**
 * Read, validate and downscale an image into a `RoomPhoto`.
 *
 * Throws with a user-facing message when the file is rejected or cannot be
 * decoded, so the caller can show the reason in the drop zone.
 */
export async function prepareRoomPhoto(file: File): Promise<RoomPhoto> {
  const validation = validateImageFile(file);
  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const originalDataUrl = await readFileAsDataUrl(file);
  const image = await loadImage(originalDataUrl);

  const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = longestEdge > MAX_PREVIEW_EDGE_PX ? MAX_PREVIEW_EDGE_PX / longestEdge : 1;

  const widthPx = Math.max(1, Math.round(image.naturalWidth * scale));
  const heightPx = Math.max(1, Math.round(image.naturalHeight * scale));

  // Fast path: already small enough, keep the original bytes and format.
  if (scale === 1) {
    return {
      fileName: file.name,
      mimeType: file.type || "image/jpeg",
      originalSizeBytes: file.size,
      dataUrl: originalDataUrl,
      widthPx,
      heightPx,
    };
  }

  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = heightPx;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Your browser could not resize the image.");
  }

  context.drawImage(image, 0, 0, widthPx, heightPx);

  // JPEG keeps the data URL small; transparency is not needed for a room photo.
  const dataUrl = canvas.toDataURL("image/jpeg", PREVIEW_QUALITY);

  return {
    fileName: file.name,
    mimeType: "image/jpeg",
    originalSizeBytes: file.size,
    dataUrl,
    widthPx,
    heightPx,
  };
}

/** Rough byte size of a stored data URL, for quota diagnostics. */
export function dataUrlSizeBytes(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex === -1) return 0;

  const base64 = dataUrl.slice(commaIndex + 1);
  return Math.round((base64.length * 3) / 4);
}
