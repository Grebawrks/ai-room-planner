import type { FurnitureCategory, FurnitureItem } from "@/domain/furniture/types";
import type { RoomDimensions } from "@/domain/room/types";

/** Rotation applied to an item's local axes, in degrees, clockwise. */
export type Rotation = 0 | 90 | 180 | 270;

/** A single furniture item positioned on the floor plan. */
export interface Placement {
  /** Unique per placement: the same catalogue item may be placed more than once. */
  id: string;
  itemId: string;
  name: string;
  category: FurnitureCategory;
  /** Top-left corner of the footprint, measured from the room's origin, in centimetres. */
  xCm: number;
  yCm: number;
  /** Footprint width after rotation has been applied. */
  widthCm: number;
  /** Footprint depth after rotation has been applied. */
  depthCm: number;
  heightCm: number;
  rotation: Rotation;
}

export type LayoutIssueCode =
  "out-of-bounds" | "overlap" | "crowded" | "unplaced" | "empty";

export type LayoutIssueSeverity = "error" | "warning" | "info";

export interface LayoutIssue {
  code: LayoutIssueCode;
  severity: LayoutIssueSeverity;
  message: string;
  itemIds: string[];
}

export interface LayoutMetrics {
  /** Ratio of occupied floor area to total floor area, 0..1. */
  floorUsageRatio: number;
  /** Total footprint of all placed items, in square centimetres. */
  occupiedAreaCm2: number;
  /** Free floor area, in square centimetres. */
  freeAreaCm2: number;
  placedCount: number;
}

export interface LayoutPlan {
  room: RoomDimensions;
  placements: Placement[];
  metrics: LayoutMetrics;
  issues: LayoutIssue[];
}

/** Footprint dimensions of an item once a rotation is applied. */
export function rotatedFootprint(
  item: Pick<FurnitureItem, "widthCm" | "depthCm">,
  rotation: Rotation,
): { widthCm: number; depthCm: number } {
  return rotation === 90 || rotation === 270
    ? { widthCm: item.depthCm, depthCm: item.widthCm }
    : { widthCm: item.widthCm, depthCm: item.depthCm };
}
