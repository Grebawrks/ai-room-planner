import { describe, expect, it } from "vitest";

import type { RoomDimensions } from "@/domain/room/types";

import type { Placement } from "./types";
import { CROWDED_FLOOR_USAGE_RATIO, validateLayout } from "./validator";

const ROOM: RoomDimensions = { widthCm: 400, lengthCm: 400, heightCm: 260 };

function placement(overrides: Partial<Placement> & Pick<Placement, "id">): Placement {
  return {
    itemId: overrides.id,
    name: overrides.id,
    category: "seating",
    xCm: 20,
    yCm: 20,
    widthCm: 100,
    depthCm: 50,
    heightCm: 80,
    rotation: 0,
    ...overrides,
  };
}

describe("validateLayout", () => {
  it("accepts a clean, well spaced plan", () => {
    const issues = validateLayout(ROOM, [
      placement({ id: "a", xCm: 20, yCm: 20 }),
      placement({ id: "b", xCm: 200, yCm: 200 }),
    ]);

    expect(issues).toEqual([]);
  });

  it("flags items that leave the room", () => {
    const issues = validateLayout(ROOM, [
      placement({ id: "wide", xCm: 350, widthCm: 100 }),
    ]);

    expect(issues.some((issue) => issue.code === "out-of-bounds")).toBe(true);
    expect(issues.find((issue) => issue.code === "out-of-bounds")?.severity).toBe(
      "error",
    );
  });

  it("flags overlapping items as errors", () => {
    const issues = validateLayout(ROOM, [
      placement({ id: "a", xCm: 20, yCm: 20 }),
      placement({ id: "b", xCm: 30, yCm: 30 }),
    ]);

    const overlap = issues.find((issue) => issue.code === "overlap");
    expect(overlap?.severity).toBe("error");
    expect(overlap?.itemIds).toEqual(["a", "b"]);
  });

  it("warns when the floor is crowded", () => {
    // Four 100x100 blocks on a 250x250 floor cover 40 000 of 62 500 cm² (64%).
    const smallRoom: RoomDimensions = { widthCm: 250, lengthCm: 250, heightCm: 260 };
    const crowded = validateLayout(smallRoom, [
      placement({ id: "a", xCm: 5, yCm: 5, widthCm: 100, depthCm: 100 }),
      placement({ id: "b", xCm: 115, yCm: 5, widthCm: 100, depthCm: 100 }),
      placement({ id: "c", xCm: 5, yCm: 115, widthCm: 100, depthCm: 100 }),
      placement({ id: "d", xCm: 115, yCm: 115, widthCm: 100, depthCm: 100 }),
    ]);

    expect(crowded.some((issue) => issue.code === "crowded")).toBe(true);
    expect(CROWDED_FLOOR_USAGE_RATIO).toBeGreaterThan(0);
    expect(CROWDED_FLOOR_USAGE_RATIO).toBeLessThan(1);
  });

  it("reports an empty plan as informational", () => {
    const issues = validateLayout(ROOM, []);

    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe("empty");
    expect(issues[0].severity).toBe("info");
  });
});
