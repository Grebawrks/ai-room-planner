/**
 * Independent validation pass over a generated plan.
 *
 * The engine already avoids overlaps, but the validator exists so the output is
 * checked against the rules rather than trusted because the generator "should"
 * be correct. It also powers the warnings shown in the UI.
 */

import type { RoomDimensions } from "@/domain/room/types";

import { computeMetrics, ITEM_GAP_CM, WALL_CLEARANCE_CM } from "./engine";
import type { LayoutIssue, LayoutPlan, Placement } from "./types";

/** Above this share of the floor, a room starts to feel crowded. */
export const CROWDED_FLOOR_USAGE_RATIO = 0.6;

function intersect(a: Placement, b: Placement): boolean {
  return (
    a.xCm < b.xCm + b.widthCm &&
    a.xCm + a.widthCm > b.xCm &&
    a.yCm < b.yCm + b.depthCm &&
    a.yCm + a.depthCm > b.yCm
  );
}

function touchesRoomBounds(room: RoomDimensions, placement: Placement): boolean {
  return (
    placement.xCm < WALL_CLEARANCE_CM - 0.001 ||
    placement.yCm < WALL_CLEARANCE_CM - 0.001 ||
    placement.xCm + placement.widthCm > room.widthCm - WALL_CLEARANCE_CM + 0.001 ||
    placement.yCm + placement.depthCm > room.lengthCm - WALL_CLEARANCE_CM + 0.001
  );
}

/** Validate placements against the room geometry and the planner's own rules. */
export function validateLayout(
  room: RoomDimensions,
  placements: readonly Placement[],
): LayoutIssue[] {
  const issues: LayoutIssue[] = [];

  for (const placement of placements) {
    if (
      placement.xCm < 0 ||
      placement.yCm < 0 ||
      placement.xCm + placement.widthCm > room.widthCm ||
      placement.yCm + placement.depthCm > room.lengthCm
    ) {
      issues.push({
        code: "out-of-bounds",
        severity: "error",
        message: `${placement.name} extends beyond the room boundary.`,
        itemIds: [placement.itemId],
      });
      continue;
    }

    if (touchesRoomBounds(room, placement)) {
      issues.push({
        code: "out-of-bounds",
        severity: "warning",
        message: `${placement.name} is closer than ${WALL_CLEARANCE_CM} cm to a wall.`,
        itemIds: [placement.itemId],
      });
    }
  }

  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      const a = placements[i];
      const b = placements[j];

      if (intersect(a, b)) {
        issues.push({
          code: "overlap",
          severity: "error",
          message: `${a.name} overlaps with ${b.name}.`,
          itemIds: [a.itemId, b.itemId],
        });
        continue;
      }

      // For two non-intersecting rectangles the separation equals the larger of
      // the two axis gaps. Flag only pairs tighter than the engine's own rule,
      // so the warning reflects a real deviation instead of intended wall packing.
      const horizontalGap = Math.max(
        b.xCm - (a.xCm + a.widthCm),
        a.xCm - (b.xCm + b.widthCm),
      );
      const verticalGap = Math.max(
        b.yCm - (a.yCm + a.depthCm),
        a.yCm - (b.yCm + b.depthCm),
      );
      const gap = Math.max(horizontalGap, verticalGap);

      if (gap < ITEM_GAP_CM) {
        issues.push({
          code: "overlap",
          severity: "warning",
          message: `${a.name} and ${b.name} are only ${Math.round(gap)} cm apart.`,
          itemIds: [a.itemId, b.itemId],
        });
      }
    }
  }

  const metrics = computeMetrics(room, placements);

  if (metrics.floorUsageRatio > CROWDED_FLOOR_USAGE_RATIO) {
    issues.push({
      code: "crowded",
      severity: "warning",
      message: `Furniture covers ${Math.round(
        metrics.floorUsageRatio * 100,
      )}% of the floor; consider a larger room or fewer pieces.`,
      itemIds: placements.map((placement) => placement.itemId),
    });
  }

  if (placements.length === 0) {
    issues.push({
      code: "empty",
      severity: "info",
      message: "The plan is empty: no furniture fits with the current dimensions.",
      itemIds: [],
    });
  }

  return issues;
}

/** Validate a plan and return a new plan with the merged issue list. */
export function withValidation(plan: LayoutPlan): LayoutPlan {
  return {
    ...plan,
    issues: [...plan.issues, ...validateLayout(plan.room, plan.placements)],
  };
}
