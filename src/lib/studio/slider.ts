/**
 * Pure logic for the before/after slider.
 *
 * Extracted from the component so the geometry and keyboard behaviour can be
 * unit tested in jsdom without simulating pointer drags.
 */

export const MIN_PERCENT = 0;
export const MAX_PERCENT = 100;

/** Keyboard step for one arrow press, in percent. */
export const KEYBOARD_STEP = 5;

/** Clamp an arbitrary number into the 0-100 range. */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 50;
  if (value < MIN_PERCENT) return MIN_PERCENT;
  if (value > MAX_PERCENT) return MAX_PERCENT;
  return value;
}

/**
 * Convert a pointer position into a percentage of the track.
 *
 * Returns `fallback` when the rect has no width, which happens before layout or
 * in jsdom where elements report zero dimensions.
 */
export function percentFromClientX(
  clientX: number,
  rect: { left: number; width: number },
  fallback = 50,
): number {
  if (!Number.isFinite(clientX) || rect.width <= 0) return fallback;

  const ratio = ((clientX - rect.left) / rect.width) * 100;
  return clampPercent(ratio);
}

/**
 * New percentage after a key press, or `null` when the key is not handled.
 *
 * Home and End jump to the extremes, which is what a screen reader user expects
 * from a slider.
 */
export function percentAfterKey(
  current: number,
  key: string,
  step: number = KEYBOARD_STEP,
): number | null {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return clampPercent(current - step);
    case "ArrowRight":
    case "ArrowUp":
      return clampPercent(current + step);
    case "Home":
      return MIN_PERCENT;
    case "End":
      return MAX_PERCENT;
    default:
      return null;
  }
}

/** Which image layer is visible for a given view mode. */
export type SliderViewMode = "split" | "before" | "after";

export interface SliderLayers {
  /** Opacity of the "after" image clipped to the right of the handle. */
  afterClipPercent: number;
  showBefore: boolean;
  showHandle: boolean;
}

/**
 * Resolve layer visibility.
 *
 * In `split` mode the after image is clipped at the handle; the single-image
 * modes hide the handle entirely so the picture is unobstructed.
 */
export function resolveLayers(
  mode: SliderViewMode,
  percent: number,
): SliderLayers {
  if (mode === "before") {
    return { afterClipPercent: 0, showBefore: true, showHandle: false };
  }

  if (mode === "after") {
    return { afterClipPercent: 100, showBefore: false, showHandle: false };
  }

  return { afterClipPercent: clampPercent(percent), showBefore: true, showHandle: true };
}

/** Filename for a downloaded render. */
export function downloadFilename(label: string, extension = "png"): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return `${slug.length > 0 ? slug : "render"}.${extension}`;
}
