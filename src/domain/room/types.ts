/**
 * Room domain types.
 *
 * All physical measurements are stored as whole centimetres. Keeping a single
 * integer unit avoids floating point drift in the geometry code and maps
 * directly onto the SQLite INTEGER columns.
 */

export const ROOM_TYPES = [
  "living-room",
  "bedroom",
  "kitchen",
  "office",
  "bathroom",
  "dining-room",
] as const;

export type RoomType = (typeof ROOM_TYPES)[number];

export interface RoomDimensions {
  /** Wall length along the X axis, in centimetres. */
  widthCm: number;
  /** Wall length along the Y axis, in centimetres. */
  lengthCm: number;
  /** Floor to ceiling height, in centimetres. */
  heightCm: number;
}

export interface Room extends RoomDimensions {
  id: string;
  name: string;
  roomType: RoomType;
  /** ISO-8601 timestamp. */
  createdAt: string;
  /** ISO-8601 timestamp. */
  updatedAt: string;
}

/** Area of the floor plan in square centimetres. */
export function roomAreaCm2(dimensions: RoomDimensions): number {
  return dimensions.widthCm * dimensions.lengthCm;
}
