import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge conditional class names and resolve conflicting Tailwind utilities.
 * The last conflicting utility wins, which keeps component APIs predictable.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Render a dimension for the UI, e.g. formatDimension(240) -> "240 cm". */
export function formatDimension(value: number, unit = "cm"): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${unit}`;
}

/** Convert square centimetres to square metres, rounded to one decimal. */
export function squareCmToSquareM(value: number): number {
  return Math.round((value / 10_000) * 10) / 10;
}

/** Human readable area, e.g. "21.8 m²". */
export function formatArea(value: number): string {
  return `${squareCmToSquareM(value)} m\u00B2`;
}

/** Stable identifier for new records (database columns are TEXT primary keys). */
export function createId(): string {
  return crypto.randomUUID();
}
