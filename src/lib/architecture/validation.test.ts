import { describe, expect, it } from "vitest";

import {
  calculateFloorArea,
  calculatePerimeter,
  calculateVolume,
  canLeaveStep,
  countFurnitureItems,
  groupIssuesByPath,
  MAX_CEILING_HEIGHT_M,
  MAX_NAME_LENGTH,
  MAX_ROOM_DIMENSION_M,
  MIN_CEILING_HEIGHT_M,
  MIN_ROOM_DIMENSION_M,
  round2,
  runSpatialChecks,
  stepForPath,
  validateDimensions,
  validateName,
  validateOpenings,
  validateProjectContent,
} from "./validation";
import { createEmptyProjectContent, type RoomProjectContent } from "@/types/architecture";

/** A complete, valid content object used as the base for mutations. */
function validContent(patch: Partial<RoomProjectContent> = {}): RoomProjectContent {
  return { ...createEmptyProjectContent(), name: "Living room", ...patch };
}

describe("calculateFloorArea", () => {
  it("multiplies the two floor dimensions", () => {
    expect(calculateFloorArea({ widthM: 4, lengthM: 5, ceilingHeightM: 2.6 })).toBe(20);
  });

  it("rounds to two decimals", () => {
    expect(calculateFloorArea({ widthM: 3.33, lengthM: 4.44, ceilingHeightM: null })).toBe(
      14.79,
    );
  });

  it("returns 0 for unusable input instead of NaN", () => {
    expect(calculateFloorArea({ widthM: 0, lengthM: 5, ceilingHeightM: null })).toBe(0);
    expect(calculateFloorArea({ widthM: Number.NaN, lengthM: 5, ceilingHeightM: null })).toBe(
      0,
    );
  });
});

describe("calculateVolume", () => {
  it("multiplies floor area by ceiling height", () => {
    expect(calculateVolume({ widthM: 4, lengthM: 5, ceilingHeightM: 2.6 })).toBe(52);
  });

  it("returns null when the ceiling height is unknown", () => {
    expect(calculateVolume({ widthM: 4, lengthM: 5, ceilingHeightM: null })).toBeNull();
  });
});

describe("calculatePerimeter", () => {
  it("returns the wall length total", () => {
    expect(calculatePerimeter({ widthM: 4, lengthM: 5, ceilingHeightM: null })).toBe(18);
  });
});

describe("round2", () => {
  it("rounds to two decimals", () => {
    expect(round2(3.14159)).toBe(3.14);
    expect(round2(2)).toBe(2);
  });
});

describe("validateDimensions", () => {
  it("accepts realistic dimensions", () => {
    expect(validateDimensions({ widthM: 4.2, lengthM: 5.4, ceilingHeightM: 2.7 })).toEqual([]);
  });

  it("accepts an omitted ceiling height", () => {
    expect(validateDimensions({ widthM: 4, lengthM: 5, ceilingHeightM: null })).toEqual([]);
  });

  it("rejects a width below the minimum", () => {
    const issues = validateDimensions({
      widthM: MIN_ROOM_DIMENSION_M - 0.1,
      lengthM: 5,
      ceilingHeightM: null,
    });

    expect(issues).toHaveLength(1);
    expect(issues[0].path).toBe("dimensions.widthM");
  });

  it("rejects a length above the maximum and hints at a unit mistake", () => {
    const issues = validateDimensions({
      widthM: 4,
      lengthM: MAX_ROOM_DIMENSION_M + 1,
      ceilingHeightM: null,
    });

    expect(issues[0].path).toBe("dimensions.lengthM");
    expect(issues[0].message).toContain("centimetres");
  });

  it("rejects zero and negative dimensions", () => {
    expect(
      validateDimensions({ widthM: 0, lengthM: 5, ceilingHeightM: null }),
    ).not.toHaveLength(0);
    expect(
      validateDimensions({ widthM: -3, lengthM: 5, ceilingHeightM: null }),
    ).not.toHaveLength(0);
  });

  it("rejects a ceiling height outside the realistic range", () => {
    const tooLow = validateDimensions({
      widthM: 4,
      lengthM: 5,
      ceilingHeightM: MIN_CEILING_HEIGHT_M - 0.5,
    });
    const tooHigh = validateDimensions({
      widthM: 4,
      lengthM: 5,
      ceilingHeightM: MAX_CEILING_HEIGHT_M + 1,
    });

    expect(tooLow[0].path).toBe("dimensions.ceilingHeightM");
    expect(tooHigh[0].path).toBe("dimensions.ceilingHeightM");
  });
});

describe("validateOpenings", () => {
  it("accepts whole numbers in range", () => {
    expect(validateOpenings({ doors: 1, windows: 3 })).toEqual([]);
  });

  it("rejects fractional counts", () => {
    const issues = validateOpenings({ doors: 1.5, windows: 2 });

    expect(issues[0].path).toBe("openings.doors");
  });

  it("rejects negative counts", () => {
    expect(validateOpenings({ doors: -1, windows: 2 })).not.toHaveLength(0);
  });

  it("accepts zero for both, since a room may genuinely have none", () => {
    expect(validateOpenings({ doors: 0, windows: 0 })).toEqual([]);
  });
});

describe("validateName", () => {
  it("accepts a reasonable name", () => {
    expect(validateName("Living room")).toEqual([]);
  });

  it("rejects an empty or whitespace-only name", () => {
    expect(validateName("")).toHaveLength(1);
    expect(validateName("   ")).toHaveLength(1);
  });

  it("rejects a name past the maximum length", () => {
    expect(validateName("x".repeat(MAX_NAME_LENGTH + 1))).toHaveLength(1);
  });
});

describe("validateProjectContent", () => {
  it("accepts a complete project", () => {
    expect(validateProjectContent(validContent())).toEqual([]);
  });

  it("reports every problem at once", () => {
    const issues = validateProjectContent(
      validContent({
        name: "",
        dimensions: { widthM: 0, lengthM: 0, ceilingHeightM: 0 },
      }),
    );

    const paths = issues.map((issue) => issue.path);
    expect(paths).toContain("name");
    expect(paths).toContain("dimensions.widthM");
    expect(paths).toContain("dimensions.lengthM");
    expect(paths.length).toBeGreaterThanOrEqual(4);
  });

  it("rejects text fields that exceed their limits", () => {
    const content = validContent();
    content.style.additionalInstructions = "x".repeat(1001);

    expect(validateProjectContent(content).map((issue) => issue.path)).toContain(
      "style.additionalInstructions",
    );
  });
});

describe("groupIssuesByPath", () => {
  it("groups messages by field path", () => {
    const grouped = groupIssuesByPath([
      { path: "a", message: "one" },
      { path: "a", message: "two" },
      { path: "b", message: "three" },
    ]);

    expect(grouped.a).toEqual(["one", "two"]);
    expect(grouped.b).toEqual(["three"]);
  });
});

describe("stepForPath", () => {
  it("maps style fields to the style step", () => {
    expect(stepForPath("style.styleId")).toBe("style");
  });

  it("maps the name to the save step", () => {
    expect(stepForPath("name")).toBe("save");
  });

  it("maps everything else to the parameters step", () => {
    expect(stepForPath("dimensions.widthM")).toBe("parameters");
  });
});

describe("countFurnitureItems", () => {
  it("counts comma separated entries", () => {
    expect(countFurnitureItems("Sofa, table, lamp")).toBe(3);
  });

  it("ignores empty segments and whitespace", () => {
    expect(countFurnitureItems("Sofa, , lamp,")).toBe(2);
    expect(countFurnitureItems("   ")).toBe(0);
  });

  it("handles semicolons and newlines", () => {
    expect(countFurnitureItems("Sofa; table\nlamp")).toBe(3);
  });
});

describe("runSpatialChecks", () => {
  it("accepts a well proportioned room without warnings", () => {
    const notes = runSpatialChecks(
      validContent({
        dimensions: { widthM: 4.2, lengthM: 5.4, ceilingHeightM: 2.7 },
        openings: { doors: 1, windows: 3 },
        naturalLight: "high",
      }),
    );

    expect(notes.every((note) => note.severity === "info")).toBe(true);
  });

  it("warns when the room has no windows", () => {
    const notes = runSpatialChecks(validContent({ openings: { doors: 1, windows: 0 } }));

    expect(notes.some((note) => note.id === "no-windows")).toBe(true);
  });

  it("warns when the room has no doors", () => {
    const notes = runSpatialChecks(validContent({ openings: { doors: 0, windows: 2 } }));

    expect(notes.some((note) => note.id === "no-doors")).toBe(true);
  });

  it("warns when the area is below the room type minimum", () => {
    const notes = runSpatialChecks(
      validContent({
        roomType: "bedroom",
        dimensions: { widthM: 2, lengthM: 2.5, ceilingHeightM: 2.5 },
      }),
    );

    expect(notes.some((note) => note.id === "area-below-typical")).toBe(true);
  });

  it("warns about a low ceiling", () => {
    const notes = runSpatialChecks(
      validContent({ dimensions: { widthM: 4, lengthM: 5, ceilingHeightM: 2.2 } }),
    );

    expect(notes.some((note) => note.id === "low-ceiling")).toBe(true);
  });

  it("notes each selected structural constraint", () => {
    const notes = runSpatialChecks(
      validContent({ constraints: ["radiator", "sloped-ceiling", "column"] }),
    );
    const ids = notes.map((note) => note.id);

    expect(ids).toContain("radiator");
    expect(ids).toContain("sloped-ceiling");
    expect(ids).toContain("column");
  });

  it("notes a missing ceiling height", () => {
    const notes = runSpatialChecks(
      validContent({ dimensions: { widthM: 4, lengthM: 5, ceilingHeightM: null } }),
    );

    expect(notes.some((note) => note.id === "ceiling-missing")).toBe(true);
  });

  it("never returns a blocking error severity", () => {
    const notes = runSpatialChecks(
      validContent({
        dimensions: { widthM: 1.5, lengthM: 1.5, ceilingHeightM: 2.1 },
        openings: { doors: 0, windows: 0 },
        constraints: ["low-ceiling"],
      }),
    );

    expect(notes.every((note) => note.severity !== "error")).toBe(true);
  });
});

describe("canLeaveStep", () => {
  it("allows leaving the parameters step with valid numbers", () => {
    expect(canLeaveStep(validContent(), 1).ok).toBe(true);
  });

  it("blocks the parameters step when a dimension is invalid", () => {
    const result = canLeaveStep(
      validContent({ dimensions: { widthM: 0, lengthM: 5, ceilingHeightM: null } }),
      1,
    );

    expect(result.ok).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it("never blocks the photo, style or review steps", () => {
    const content = validContent({ name: "" });

    expect(canLeaveStep(content, 0).ok).toBe(true);
    expect(canLeaveStep(content, 2).ok).toBe(true);
    expect(canLeaveStep(content, 3).ok).toBe(true);
  });
});
