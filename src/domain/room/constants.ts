import type { RoomType } from "./types";

export interface RoomTypeDefinition {
  value: RoomType;
  label: string;
  description: string;
  /** Sensible starting size for a new room, in centimetres. */
  defaultWidthCm: number;
  defaultLengthCm: number;
  defaultHeightCm: number;
}

/** Presentation metadata for every supported room type. */
export const ROOM_TYPE_DEFINITIONS: readonly RoomTypeDefinition[] = [
  {
    value: "living-room",
    label: "Living room",
    description: "Relaxed seating around a coffee table.",
    defaultWidthCm: 420,
    defaultLengthCm: 520,
    defaultHeightCm: 260,
  },
  {
    value: "bedroom",
    label: "Bedroom",
    description: "Bed, storage and a quiet circulation path.",
    defaultWidthCm: 360,
    defaultLengthCm: 440,
    defaultHeightCm: 260,
  },
  {
    value: "kitchen",
    label: "Kitchen",
    description: "Work counters, appliances and a small dining spot.",
    defaultWidthCm: 320,
    defaultLengthCm: 380,
    defaultHeightCm: 260,
  },
  {
    value: "office",
    label: "Home office",
    description: "Desk, storage and an ergonomic chair zone.",
    defaultWidthCm: 300,
    defaultLengthCm: 340,
    defaultHeightCm: 260,
  },
  {
    value: "bathroom",
    label: "Bathroom",
    description: "Compact sanitary layout with clear access.",
    defaultWidthCm: 200,
    defaultLengthCm: 260,
    defaultHeightCm: 240,
  },
  {
    value: "dining-room",
    label: "Dining room",
    description: "Table centred for comfortable circulation.",
    defaultWidthCm: 360,
    defaultLengthCm: 420,
    defaultHeightCm: 270,
  },
];

/** Look up the definition for a room type, falling back to the first entry. */
export function getRoomTypeDefinition(value: RoomType): RoomTypeDefinition {
  const definition = ROOM_TYPE_DEFINITIONS.find((entry) => entry.value === value);
  return definition ?? ROOM_TYPE_DEFINITIONS[0];
}

/** Display label for a room type key. */
export function roomTypeLabel(value: RoomType): string {
  return getRoomTypeDefinition(value).label;
}
