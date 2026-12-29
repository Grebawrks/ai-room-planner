import { describe, expect, it } from "vitest";

import { createEmptyProjectContent } from "@/types/architecture";
import type { RoomProjectContent } from "@/types/architecture";

import {
  buildPhotoPath,
  dataUrlToBlob,
  extensionForMimeType,
  extractRoomParameters,
  mapContentToInsert,
  mapRowToProject,
  type ProjectRow,
} from "./mappers";

/**
 * Tests for the pure mapping helpers.
 *
 * No Supabase client and no network: these functions only reshape data, which is
 * exactly why they were extracted from the repository.
 */

const USER_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";

/**
 * A complete project used as the base for each test.
 *
 * The explicit return type matters: without it TypeScript infers the literal
 * arrays as readonly, which is not assignable to the mutable domain model.
 */
function baseContent(): RoomProjectContent {
  return {
    ...createEmptyProjectContent(),
    name: "Living room",
    roomType: "living-room",
    dimensions: { widthM: 4.2, lengthM: 5.4, ceilingHeightM: 2.7 },
    openings: { doors: 1, windows: 3 },
    naturalLight: "high",
    existingFurniture: "Oak sideboard",
    constraints: ["radiator"],
  };
}

function row(overrides: Partial<ProjectRow> = {}): ProjectRow {
  return {
    id: PROJECT_ID,
    user_id: USER_ID,
    name: "Living room",
    room_type: "living-room",
    style: "scandinavian",
    status: "draft",
    room_parameters: extractRoomParameters(baseContent()),
    prepared_prompt: null,
    original_photo_path: null,
    created_at: "2026-01-01T10:00:00.000Z",
    updated_at: "2026-01-02T10:00:00.000Z",
    ...overrides,
  };
}

describe("extensionForMimeType", () => {
  it("maps the supported image types", () => {
    expect(extensionForMimeType("image/png")).toBe("png");
    expect(extensionForMimeType("image/webp")).toBe("webp");
    expect(extensionForMimeType("image/jpeg")).toBe("jpg");
  });

  it("falls back to jpg for anything unknown", () => {
    expect(extensionForMimeType("image/avif")).toBe("jpg");
    expect(extensionForMimeType("")).toBe("jpg");
  });

  it("is case insensitive", () => {
    expect(extensionForMimeType("IMAGE/PNG")).toBe("png");
  });
});

describe("buildPhotoPath", () => {
  it("puts the user id in the first path segment", () => {
    const path = buildPhotoPath(USER_ID, PROJECT_ID, "image/jpeg");

    expect(path).toBe(`${USER_ID}/${PROJECT_ID}.jpg`);
  });

  it("uses the extension for the MIME type", () => {
    expect(buildPhotoPath(USER_ID, PROJECT_ID, "image/webp")).toMatch(/\.webp$/);
  });

  it("produces a path the Storage RLS policy accepts", () => {
    // The policy compares (storage.foldername(name))[1] with auth.uid().
    const path = buildPhotoPath(USER_ID, PROJECT_ID, "image/png");
    expect(path.split("/")[0]).toBe(USER_ID);
  });
});

describe("extractRoomParameters", () => {
  it("drops the photo but keeps everything else", () => {
    const content = {
      ...baseContent(),
      photo: {
        fileName: "room.jpg",
        mimeType: "image/jpeg",
        originalSizeBytes: 1024,
        dataUrl: "data:image/jpeg;base64,AAAA",
        widthPx: 100,
        heightPx: 80,
      },
    };

    const parameters = extractRoomParameters(content);

    expect(parameters).not.toHaveProperty("photo");
    expect(parameters.roomType).toBe("living-room");
    expect(parameters.dimensions.widthM).toBe(4.2);
    expect(parameters.constraints).toEqual(["radiator"]);
    expect(JSON.stringify(parameters)).not.toContain("base64");
  });

  it("copies the constraints array instead of sharing the reference", () => {
    const content = baseContent();
    const parameters = extractRoomParameters(content);

    expect(parameters.constraints).not.toBe(content.constraints);
    expect(parameters.constraints).toEqual(content.constraints);
  });
});

describe("mapContentToInsert", () => {
  it("builds a row payload with the owner id", () => {
    const insert = mapContentToInsert(baseContent(), USER_ID);

    expect(insert.user_id).toBe(USER_ID);
    expect(insert.name).toBe("Living room");
    expect(insert.room_type).toBe("living-room");
    expect(insert.style).toBe("scandinavian");
    expect(insert.status).toBe("draft");
  });

  it("trims the name", () => {
    const content = { ...baseContent(), name: "   Spaced name   " };
    expect(mapContentToInsert(content, USER_ID).name).toBe("Spaced name");
  });

  it("defaults the prompt and photo path to null", () => {
    const insert = mapContentToInsert(baseContent(), USER_ID);

    expect(insert.prepared_prompt).toBeNull();
    expect(insert.original_photo_path).toBeNull();
  });

  it("passes through the prepared prompt when given", () => {
    const prompt = { schemaVersion: 1, promptText: "x" };
    const insert = mapContentToInsert(baseContent(), USER_ID, { preparedPrompt: prompt });

    expect(insert.prepared_prompt).toEqual(prompt);
  });
});

describe("mapRowToProject", () => {
  it("maps a row back into the domain model", () => {
    const project = mapRowToProject(row());

    expect(project.id).toBe(PROJECT_ID);
    expect(project.kind).toBe("draft");
    expect(project.name).toBe("Living room");
    expect(project.roomType).toBe("living-room");
    expect(project.style.styleId).toBe("scandinavian");
    expect(project.dimensions.widthM).toBe(4.2);
    expect(project.openings.windows).toBe(3);
    expect(project.createdAt).toBe("2026-01-01T10:00:00.000Z");
  });

  it("never exposes a photo, because the binary lives in Storage", () => {
    const project = mapRowToProject(row({ original_photo_path: `${USER_ID}/${PROJECT_ID}.jpg` }));

    expect(project.photo).toBeNull();
  });

  it("round-trips content through insert and back", () => {
    const original = baseContent();
    const insert = mapContentToInsert(original, USER_ID);
    const project = mapRowToProject(
      row({ room_parameters: insert.room_parameters, name: insert.name }),
    );

    expect(project.roomType).toBe(original.roomType);
    expect(project.dimensions).toEqual(original.dimensions);
    expect(project.openings).toEqual(original.openings);
    expect(project.naturalLight).toBe(original.naturalLight);
    expect(project.existingFurniture).toBe(original.existingFurniture);
    expect(project.constraints).toEqual(original.constraints);
    expect(project.style.styleId).toBe(original.style.styleId);
  });

  it("falls back to defaults when the JSON column is empty", () => {
    const project = mapRowToProject(row({ room_parameters: null }));
    const fallback = createEmptyProjectContent();

    expect(project.roomType).toBe(fallback.roomType);
    expect(project.dimensions.widthM).toBe(fallback.dimensions.widthM);
    expect(project.style.styleId).toBe(fallback.style.styleId);
    expect(project.constraints).toEqual([]);
  });

  it("tolerates a partially filled JSON column", () => {
    const project = mapRowToProject(
      row({ room_parameters: { roomType: "office" } as never }),
    );

    expect(project.roomType).toBe("office");
    // Missing sub-objects fall back rather than throwing.
    expect(project.dimensions.widthM).toBeGreaterThan(0);
  });
});

describe("dataUrlToBlob", () => {
  it("decodes a base64 data URL into a typed Blob", () => {
    // "hi" in base64 is "aGk=".
    const blob = dataUrlToBlob("data:image/png;base64,aGk=");

    expect(blob.type).toBe("image/png");
    expect(blob.size).toBe(2);
  });

  it("defaults to image/jpeg when the header has no MIME type", () => {
    const blob = dataUrlToBlob("data:;base64,aGk=");
    expect(blob.type).toBe("image/jpeg");
  });

  it("throws on a string that is not a data URL", () => {
    expect(() => dataUrlToBlob("not-a-data-url")).toThrow();
  });
});
