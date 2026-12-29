import { describe, expect, it } from "vitest";

import {
  buildPromptPayload,
  buildPromptText,
  promptFurnitureCount,
  renderPromptText,
} from "./promptBuilder";
import { createEmptyProjectContent, type RoomProjectContent } from "@/types/architecture";

function content(patch: Partial<RoomProjectContent> = {}): RoomProjectContent {
  return { ...createEmptyProjectContent(), name: "Living room", ...patch };
}

describe("buildPromptPayload", () => {
  it("produces a versioned payload", () => {
    const payload = buildPromptPayload(content());

    expect(payload.schemaVersion).toBe(1);
    expect(payload.subject).toContain("scandinavian");
    expect(payload.subject).toContain("living room");
  });

  it("carries the room measurements and derived areas", () => {
    const payload = buildPromptPayload(
      content({ dimensions: { widthM: 4, lengthM: 5, ceilingHeightM: 2.6 } }),
    );

    expect(payload.room.widthM).toBe(4);
    expect(payload.room.lengthM).toBe(5);
    expect(payload.room.ceilingHeightM).toBe(2.6);
    expect(payload.room.floorAreaM2).toBe(20);
    expect(payload.room.volumeM3).toBe(52);
  });

  it("reports a null volume when the ceiling height is unknown", () => {
    const payload = buildPromptPayload(
      content({ dimensions: { widthM: 4, lengthM: 5, ceilingHeightM: null } }),
    );

    expect(payload.room.volumeM3).toBeNull();
  });

  it("includes the style palette, materials and keywords", () => {
    const payload = buildPromptPayload(content());

    expect(payload.style.id).toBe("scandinavian");
    expect(payload.style.palette.length).toBeGreaterThan(0);
    expect(payload.style.materials.length).toBeGreaterThan(0);
    expect(payload.style.keywords.length).toBeGreaterThan(0);

    for (const swatch of payload.style.palette) {
      expect(swatch.hex).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it("drops the 'none' constraint but keeps real ones", () => {
    const payload = buildPromptPayload(content({ constraints: ["none", "radiator"] }));

    expect(payload.constraints).toHaveLength(1);
    expect(payload.constraints[0].id).toBe("radiator");
  });

  it("parses the furniture lists", () => {
    const payload = buildPromptPayload(
      content({
        existingFurniture: "Oak sideboard, reading chair",
        style: {
          ...createEmptyProjectContent().style,
          preferredFurniture: "Sofa; table\nlamp",
        },
      }),
    );

    expect(payload.furniture.wanted).toEqual(["Sofa", "table", "lamp"]);
    expect(payload.furniture.existing).toEqual(["Oak sideboard", "reading chair"]);
    expect(payload.furniture.totalCount).toBe(5);
  });

  it("omits userNotes when both text fields are empty", () => {
    expect(buildPromptPayload(content()).userNotes).toBeUndefined();
  });

  it("includes userNotes when the user typed something", () => {
    const payload = buildPromptPayload(
      content({
        style: {
          ...createEmptyProjectContent().style,
          colorPreferences: "Muted sage",
          additionalInstructions: "Cat friendly fabrics only",
        },
      }),
    );

    expect(payload.userNotes?.colors).toBe("Muted sage");
    expect(payload.userNotes?.additional).toBe("Cat friendly fabrics only");
  });

  it("flags whether a reference image is available", () => {
    const withoutPhoto = buildPromptPayload(content());
    expect(withoutPhoto.usesReferenceImage).toBe(false);

    const withPhoto = buildPromptPayload(
      content({
        photo: {
          fileName: "room.jpg",
          mimeType: "image/jpeg",
          originalSizeBytes: 1024,
          dataUrl: "data:image/jpeg;base64,AAAA",
          widthPx: 100,
          heightPx: 80,
        },
      }),
    );
    expect(withPhoto.usesReferenceImage).toBe(true);
  });

  it("adds constraint specific negative keywords", () => {
    const payload = buildPromptPayload(content({ constraints: ["radiator"] }));

    expect(payload.negativePrompt).toContain("sofa blocking a radiator");
  });

  it("is deterministic", () => {
    const input = content({ constraints: ["column"] });

    expect(buildPromptPayload(input)).toEqual(buildPromptPayload(input));
  });

  it("never leaks the base64 image into the prompt text", () => {
    const payload = buildPromptPayload(
      content({
        photo: {
          fileName: "room.jpg",
          mimeType: "image/jpeg",
          originalSizeBytes: 2048,
          dataUrl: "data:image/jpeg;base64,SUPERSECRETPAYLOAD",
          widthPx: 10,
          heightPx: 10,
        },
      }),
    );

    expect(payload.promptText).not.toContain("SUPERSECRETPAYLOAD");
    expect(JSON.stringify(payload)).not.toContain("SUPERSECRETPAYLOAD");
  });
});

describe("renderPromptText", () => {
  it("mentions the room size, area and natural light", () => {
    const payload = buildPromptPayload(
      content({ dimensions: { widthM: 4, lengthM: 5, ceilingHeightM: 2.6 } }),
    );

    expect(payload.promptText).toContain("4 m");
    expect(payload.promptText).toContain("5 m");
    expect(payload.promptText).toContain("20 m²");
    expect(payload.promptText).toContain("medium natural light");
  });

  it("uses singular for a single window", () => {
    const payload = buildPromptPayload(content({ openings: { doors: 1, windows: 1 } }));

    expect(payload.promptText).toContain("1 window");
    expect(payload.promptText).not.toContain("1 windows");
  });

  it("adds a reference-photo instruction when a photo exists", () => {
    const payload = buildPromptPayload(
      content({
        photo: {
          fileName: "room.jpg",
          mimeType: "image/jpeg",
          originalSizeBytes: 10,
          dataUrl: "data:image/jpeg;base64,AAAA",
          widthPx: 1,
          heightPx: 1,
        },
      }),
    );

    expect(payload.promptText).toContain("reference photo");
  });

  it("falls back to a doorway shot when there is no photo", () => {
    const payload = buildPromptPayload(content());

    expect(payload.promptText).toContain("from the doorway");
  });

  it("renders the same text as buildPromptText", () => {
    const input = content();

    expect(buildPromptText(input)).toBe(buildPromptPayload(input).promptText);
  });

  it("is a pure function of the payload", () => {
    const payload = buildPromptPayload(content());
    const { promptText, negativePromptText, ...rest } = payload;

    expect(renderPromptText(rest)).toBe(promptText);
    expect(negativePromptText.length).toBeGreaterThan(0);
  });
});

describe("promptFurnitureCount", () => {
  it("counts both furniture lists", () => {
    expect(
      promptFurnitureCount(
        content({
          existingFurniture: "Sofa",
          style: {
            ...createEmptyProjectContent().style,
            preferredFurniture: "Table, lamp",
          },
        }),
      ),
    ).toBe(3);
  });

  it("returns 0 for empty lists", () => {
    expect(promptFurnitureCount(content())).toBe(0);
  });
});
