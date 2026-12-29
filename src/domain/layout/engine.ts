/**
 * Deterministic, rule-based floor plan generator.
 *
 * The engine is intentionally free of randomness so the same room always
 * produces the same plan. That makes the output explainable ("the sofa went to
 * the top wall because it is the largest seating piece") and unit-testable.
 *
 * Strategy: perimeter packing. Items are ordered by functional priority, then
 * by footprint. For every item we enumerate candidate positions on a coarse
 * grid (plus the exact wall-hugging positions at the far edges) and keep the
 * candidate that is closest to a wall, preferring the top-left corner on ties.
 * Furniture therefore lines the walls and leaves the middle of the room free.
 */

import { footprintAreaCm2 } from "@/domain/furniture/types";
import type { FurnitureCategory, FurnitureItem } from "@/domain/furniture/types";
import type { RoomDimensions } from "@/domain/room/types";

import {
  rotatedFootprint,
  type LayoutIssue,
  type LayoutMetrics,
  type LayoutPlan,
  type Placement,
  type Rotation,
} from "./types";

/** Minimum gap between an item and a wall, in centimetres. */
export const WALL_CLEARANCE_CM = 5;

/** Minimum gap between two neighbouring items, in centimetres. */
export const ITEM_GAP_CM = 10;

/** Candidate grid resolution, in centimetres. */
const GRID_STEP_CM = 10;

/**
 * Functional priority: the pieces that define how a room is used are placed
 * first and get the best wall positions.
 */
const CATEGORY_PRIORITY: Record<FurnitureCategory, number> = {
  bed: 0,
  seating: 1,
  table: 2,
  storage: 3,
  appliance: 4,
  lighting: 5,
  decor: 6,
};

/** Rotations that produce a distinct footprint for a rectangular item. */
const ORIENTATIONS: readonly Rotation[] = [0, 90];

interface Candidate {
  xCm: number;
  yCm: number;
  rotation: Rotation;
  widthCm: number;
  depthCm: number;
  wallDistanceCm: number;
}

/**
 * Candidate coordinates along one axis.
 *
 * The grid step grows for very large rooms so the search stays bounded (at most
 * about 36 candidates per axis) without changing the result for typical rooms.
 */
function axisPositions(roomSizeCm: number, spanCm: number): number[] {
  const min = WALL_CLEARANCE_CM;
  const max = roomSizeCm - WALL_CLEARANCE_CM - spanCm;
  if (max < min) return [];

  const usable = max - min;
  const step = Math.max(GRID_STEP_CM, Math.ceil(usable / 36 / 5) * 5);

  const positions: number[] = [];
  for (let value = min; value <= max; value += step) {
    positions.push(value);
  }

  // Always offer the exact far-wall position so items can hug both walls.
  const last = positions[positions.length - 1];
  if (last !== max) positions.push(max);

  return positions;
}

/** Distance from the item to the nearest wall, in centimetres. */
function wallDistance(
  room: RoomDimensions,
  xCm: number,
  yCm: number,
  widthCm: number,
  depthCm: number,
): number {
  return Math.min(
    xCm,
    room.widthCm - (xCm + widthCm),
    yCm,
    room.lengthCm - (yCm + depthCm),
  );
}

function collides(
  xCm: number,
  yCm: number,
  widthCm: number,
  depthCm: number,
  placed: readonly Placement[],
): boolean {
  const left = xCm - ITEM_GAP_CM;
  const top = yCm - ITEM_GAP_CM;
  const right = xCm + widthCm + ITEM_GAP_CM;
  const bottom = yCm + depthCm + ITEM_GAP_CM;

  return placed.some((other) => {
    const otherRight = other.xCm + other.widthCm;
    const otherBottom = other.yCm + other.depthCm;
    return (
      left < otherRight && right > other.xCm && top < otherBottom && bottom > other.yCm
    );
  });
}

function findPosition(
  room: RoomDimensions,
  item: FurnitureItem,
  placed: readonly Placement[],
): Candidate | null {
  let best: Candidate | null = null;

  for (const rotation of ORIENTATIONS) {
    const { widthCm, depthCm } = rotatedFootprint(item, rotation);

    for (const yCm of axisPositions(room.lengthCm, depthCm)) {
      for (const xCm of axisPositions(room.widthCm, widthCm)) {
        if (collides(xCm, yCm, widthCm, depthCm, placed)) continue;

        const candidate: Candidate = {
          xCm,
          yCm,
          rotation,
          widthCm,
          depthCm,
          wallDistanceCm: wallDistance(room, xCm, yCm, widthCm, depthCm),
        };

        if (best === null || isBetter(candidate, best)) {
          best = candidate;
        }
      }
    }
  }

  return best;
}

/** Lower wall distance wins; ties are broken top-to-bottom, then left-to-right. */
function isBetter(candidate: Candidate, current: Candidate): boolean {
  if (candidate.wallDistanceCm !== current.wallDistanceCm) {
    return candidate.wallDistanceCm < current.wallDistanceCm;
  }
  if (candidate.yCm !== current.yCm) return candidate.yCm < current.yCm;
  if (candidate.xCm !== current.xCm) return candidate.xCm < current.xCm;
  return candidate.rotation < current.rotation;
}

function compareItems(a: FurnitureItem, b: FurnitureItem): number {
  const priority = CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category];
  if (priority !== 0) return priority;

  const area = footprintAreaCm2(b) - footprintAreaCm2(a);
  if (area !== 0) return area;

  return a.name.localeCompare(b.name);
}

export function computeMetrics(
  room: RoomDimensions,
  placements: readonly Placement[],
): LayoutMetrics {
  const roomAreaCm2 = room.widthCm * room.lengthCm;
  const occupiedAreaCm2 = placements.reduce(
    (total, placement) => total + placement.widthCm * placement.depthCm,
    0,
  );
  // Overlaps are reported separately, so clamp to a sane 0..1 range.
  const ratio = roomAreaCm2 === 0 ? 0 : occupiedAreaCm2 / roomAreaCm2;

  return {
    occupiedAreaCm2,
    freeAreaCm2: Math.max(0, roomAreaCm2 - occupiedAreaCm2),
    floorUsageRatio: Math.min(1, Math.max(0, ratio)),
    placedCount: placements.length,
  };
}

/**
 * Build a floor plan for the given room and furniture set.
 * Items that cannot fit are reported as issues instead of being dropped silently.
 */
export function planLayout(
  room: RoomDimensions,
  items: readonly FurnitureItem[],
): LayoutPlan {
  const placements: Placement[] = [];
  const issues: LayoutIssue[] = [];

  const ordered = [...items].sort(compareItems);

  for (const item of ordered) {
    const position = findPosition(room, item, placements);

    if (position === null) {
      issues.push({
        code: "unplaced",
        severity: "warning",
        message: `${item.name} does not fit into ${room.widthCm} x ${room.lengthCm} cm with the required clearances.`,
        itemIds: [item.id],
      });
      continue;
    }

    placements.push({
      id: `${item.id}#${placements.length + 1}`,
      itemId: item.id,
      name: item.name,
      category: item.category,
      xCm: position.xCm,
      yCm: position.yCm,
      widthCm: position.widthCm,
      depthCm: position.depthCm,
      heightCm: item.heightCm,
      rotation: position.rotation,
    });
  }

  return {
    room,
    placements,
    metrics: computeMetrics(room, placements),
    issues,
  };
}
