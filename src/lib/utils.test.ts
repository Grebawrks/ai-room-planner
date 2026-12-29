import { describe, expect, it } from "vitest";

import { cn, formatArea, formatDimension, squareCmToSquareM } from "./utils";

describe("cn", () => {
  it("joins class names and drops falsy values", () => {
    expect(cn("a", false && "b", undefined, "c")).toBe("a c");
  });

  it("lets the later conflicting Tailwind utility win", () => {
    expect(cn("px-2", "px-5")).toBe("px-5");
  });
});

describe("formatDimension", () => {
  it("appends the unit and rounds to one decimal", () => {
    expect(formatDimension(240)).toBe("240 cm");
    expect(formatDimension(240.456)).toBe("240.5 cm");
  });
});

describe("squareCmToSquareM", () => {
  it("converts square centimetres to square metres", () => {
    expect(squareCmToSquareM(10_000)).toBe(1);
    expect(squareCmToSquareM(218_000)).toBe(21.8);
  });
});

describe("formatArea", () => {
  it("formats an area in square metres", () => {
    expect(formatArea(200_000)).toBe("20 m\u00B2");
  });
});
