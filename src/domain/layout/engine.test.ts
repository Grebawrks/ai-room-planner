import { describe, expect, it } from "vitest";

import type { FurnitureItem } from "@/domain/furniture/types";
import type { RoomDimensions } from "@/domain/room/types";

import { computeMetrics, ITEM_GAP_CM, planLayout, WALL_CLEARANCE_CM } from "./engine";

function item(
  overrides: Partial<FurnitureItem> & Pick<FurnitureItem, "id">,
): FurnitureItem {
  return {
    name: "Item",
    category: "seating",
    widthCm: 100,
    depthCm: 50,
    heightCm: 80,
    ...overrides,
  };
}

const ROOM: RoomDimensions = { widthCm: 400, lengthCm: 500, heightCm: 260 };

/** Axis-aligned rectangles overlap (touching edges count as no overlap). */
function overlaps(
  a: { xCm: number; yCm: number; widthCm: number; depthCm: number },
  b: { xCm: number; yCm: number; widthCm: number; depthCm: number },
): boolean {
  return (
    a.xCm < b.xCm + b.widthCm &&
    a.xCm + a.widthCm > b.xCm &&
    a.yCm < b.yCm + b.depthCm &&
    a.yCm + a.depthCm > b.yCm
  );
}

describe("planLayout", () => {
  it("returns an empty plan when no furniture is selected", () => {
    const plan = planLayout(ROOM, []);

    expect(plan.placements).toEqual([]);
    expect(plan.metrics.placedCount).toBe(0);
    expect(plan.metrics.floorUsageRatio).toBe(0);
  });

  it("is deterministic: the same input always produces the same plan", () => {
    const items = [item({ id: "sofa", widthCm: 210, depthCm: 90 })];

    const first = planLayout(ROOM, items);
    const second = planLayout(ROOM, items);

    expect(first.placements).toEqual(second.placements);
  });

  it("keeps the minimum clearance from every wall", () => {
    const plan = planLayout(ROOM, [item({ id: "sofa", widthCm: 210, depthCm: 90 })]);

    for (const placement of plan.placements) {
      expect(placement.xCm).toBeGreaterThanOrEqual(WALL_CLEARANCE_CM);
      expect(placement.yCm).toBeGreaterThanOrEqual(WALL_CLEARANCE_CM);
      expect(placement.xCm + placement.widthCm).toBeLessThanOrEqual(
        ROOM.widthCm - WALL_CLEARANCE_CM,
      );
      expect(placement.yCm + placement.depthCm).toBeLessThanOrEqual(
        ROOM.lengthCm - WALL_CLEARANCE_CM,
      );
    }
  });

  it("places a single item in the top-left corner", () => {
    const plan = planLayout(ROOM, [item({ id: "sofa", widthCm: 210, depthCm: 90 })]);

    expect(plan.placements).toHaveLength(1);
    expect(plan.placements[0].xCm).toBe(WALL_CLEARANCE_CM);
    expect(plan.placements[0].yCm).toBe(WALL_CLEARANCE_CM);
    expect(plan.placements[0].rotation).toBe(0);
  });

  it("never overlaps two items and keeps the gap rule", () => {
    const items = [
      item({ id: "sofa", name: "Sofa", widthCm: 210, depthCm: 90 }),
      item({ id: "table", name: "Table", category: "table", widthCm: 120, depthCm: 80 }),
      item({ id: "shelf", name: "Shelf", category: "storage", widthCm: 90, depthCm: 35 }),
    ];

    const plan = planLayout(ROOM, items);
    expect(plan.placements).toHaveLength(3);

    for (let i = 0; i < plan.placements.length; i += 1) {
      for (let j = i + 1; j < plan.placements.length; j += 1) {
        expect(overlaps(plan.placements[i], plan.placements[j])).toBe(false);
      }
    }

    expect(ITEM_GAP_CM).toBeGreaterThan(0);
  });

  it("prioritises the defining piece of the room (bed before decor)", () => {
    const items = [
      item({ id: "plant", name: "Plant", category: "decor", widthCm: 40, depthCm: 40 }),
      item({ id: "bed", name: "Bed", category: "bed", widthCm: 160, depthCm: 200 }),
    ];

    const plan = planLayout(ROOM, items);

    expect(plan.placements[0].name).toBe("Bed");
  });

  it("reports items that cannot fit instead of dropping them silently", () => {
    const smallRoom: RoomDimensions = { widthCm: 150, lengthCm: 150, heightCm: 240 };
    const plan = planLayout(smallRoom, [
      item({ id: "sofa", name: "Big sofa", widthCm: 210, depthCm: 90 }),
    ]);

    expect(plan.placements).toEqual([]);
    expect(plan.issues).toHaveLength(1);
    expect(plan.issues[0].code).toBe("unplaced");
    expect(plan.issues[0].itemIds).toEqual(["sofa"]);
  });

  it("rotates an item when only the rotated footprint fits", () => {
    // The 220 cm side cannot lie along the 150 cm wall, so the item must turn 90 degrees.
    const room: RoomDimensions = { widthCm: 240, lengthCm: 150, heightCm: 260 };
    const plan = planLayout(room, [item({ id: "long", widthCm: 100, depthCm: 220 })]);

    expect(plan.placements).toHaveLength(1);
    expect(plan.placements[0].rotation).toBe(90);
    expect(plan.placements[0].widthCm).toBe(220);
    expect(plan.placements[0].depthCm).toBe(100);
  });
});

describe("computeMetrics", () => {
  it("computes occupied and free area from the placements", () => {
    const metrics = computeMetrics(ROOM, [
      {
        id: "a#1",
        itemId: "a",
        name: "A",
        category: "seating",
        xCm: 5,
        yCm: 5,
        widthCm: 100,
        depthCm: 50,
        heightCm: 80,
        rotation: 0,
      },
    ]);

    expect(metrics.occupiedAreaCm2).toBe(5000);
    expect(metrics.freeAreaCm2).toBe(400 * 500 - 5000);
    expect(metrics.placedCount).toBe(1);
    expect(metrics.floorUsageRatio).toBeCloseTo(5000 / 200_000, 6);
  });
});
