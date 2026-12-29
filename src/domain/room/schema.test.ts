import { describe, expect, it } from "vitest";

import { roomInputSchema } from "./schema";

const VALID = {
  name: "Living room",
  roomType: "living-room" as const,
  widthCm: 400,
  lengthCm: 500,
  heightCm: 260,
};

describe("roomInputSchema", () => {
  it("accepts a realistic room", () => {
    const result = roomInputSchema.safeParse(VALID);

    expect(result.success).toBe(true);
  });

  it("rejects a room that is smaller than the supported minimum", () => {
    const result = roomInputSchema.safeParse({ ...VALID, widthCm: 100 });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["widthCm"]);
    }
  });

  it("rejects fractional centimetres", () => {
    const result = roomInputSchema.safeParse({ ...VALID, lengthCm: 500.5 });

    expect(result.success).toBe(false);
  });

  it("rejects an unknown room type", () => {
    const result = roomInputSchema.safeParse({ ...VALID, roomType: "garage" });

    expect(result.success).toBe(false);
  });

  it("trims the name and rejects a blank one", () => {
    expect(roomInputSchema.safeParse({ ...VALID, name: "  Office  " }).success).toBe(
      true,
    );
    expect(roomInputSchema.safeParse({ ...VALID, name: "   " }).success).toBe(false);
  });

  it("rejects a name longer than 60 characters", () => {
    const result = roomInputSchema.safeParse({ ...VALID, name: "x".repeat(61) });

    expect(result.success).toBe(false);
  });
});
