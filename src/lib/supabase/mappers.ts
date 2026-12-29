import { createEmptyProjectContent } from "@/types/architecture";
import type {
  BudgetTier,
  NaturalLightLevel,
  RoomProject,
  RoomProjectContent,
  RoomTypeId,
  StructuralConstraintId,
  StyleId,
} from "@/types/architecture";

/**
 * Pure mapping between the app's domain model and the `public.projects` table.
 *
 * These functions are deliberately free of any network or Supabase client, which
 * makes them trivial to unit test and keeps the repository thin: the repository
 * only moves data in and out, the mapping decisions live here.
 */

/** Row shape as returned by `select()`. Mirrors the SQL migrations. */
export interface ProjectRow {
  id: string;
  user_id: string;
  name: string;
  room_type: string;
  style: string;
  status: string;
  room_parameters: unknown;
  prepared_prompt: unknown;
  original_photo_path: string | null;
  /** Added by `002_add_generated_renders.sql`; absent on older rows. */
  generated_renders?: unknown;
  created_at: string;
  updated_at: string;
}

/** Payload for `insert()` / `update()`. */
export interface ProjectInsert {
  user_id: string;
  name: string;
  room_type: string;
  style: string;
  status: string;
  room_parameters: RoomParametersJson;
  prepared_prompt: unknown;
  original_photo_path: string | null;
  generated_renders: unknown[];
}

/**
 * The JSON stored in `room_parameters`.
 *
 * It intentionally mirrors `RoomProjectContent` minus the photo, because the
 * image binary belongs in Storage, not in a JSON column.
 */
export interface RoomParametersJson {
  roomType: RoomTypeId;
  dimensions: {
    widthM: number;
    lengthM: number;
    ceilingHeightM: number | null;
  };
  openings: {
    doors: number;
    windows: number;
  };
  naturalLight: NaturalLightLevel;
  existingFurniture: string;
  constraints: StructuralConstraintId[];
  style: {
    styleId: StyleId;
    colorPreferences: string;
    preferredFurniture: string;
    budgetTier: BudgetTier;
    additionalInstructions: string;
  };
}

/** Map a stored row back into the domain model used by the UI. */
export function mapRowToProject(row: ProjectRow): RoomProject {
  const parameters = row.room_parameters as Partial<RoomParametersJson> | null;

  // Fall back to defaults for anything missing, so a hand-edited row or an
  // older schema can never crash the dashboard.
  const fallback = createEmptyProjectContent();

  const content: RoomProjectContent = {
    ...fallback,
    name: row.name,
    roomType: (parameters?.roomType ?? fallback.roomType) as RoomTypeId,
    dimensions: {
      widthM: parameters?.dimensions?.widthM ?? fallback.dimensions.widthM,
      lengthM: parameters?.dimensions?.lengthM ?? fallback.dimensions.lengthM,
      ceilingHeightM: parameters?.dimensions?.ceilingHeightM ?? null,
    },
    openings: {
      doors: parameters?.openings?.doors ?? fallback.openings.doors,
      windows: parameters?.openings?.windows ?? fallback.openings.windows,
    },
    naturalLight: (parameters?.naturalLight ?? fallback.naturalLight) as NaturalLightLevel,
    existingFurniture: parameters?.existingFurniture ?? "",
    constraints: parameters?.constraints ?? [],
    style: {
      styleId: (parameters?.style?.styleId ?? fallback.style.styleId) as StyleId,
      colorPreferences: parameters?.style?.colorPreferences ?? "",
      preferredFurniture: parameters?.style?.preferredFurniture ?? "",
      budgetTier: (parameters?.style?.budgetTier ?? fallback.style.budgetTier) as BudgetTier,
      additionalInstructions: parameters?.style?.additionalInstructions ?? "",
    },
    // The binary is fetched separately through a signed URL.
    photo: null,
  };

  return {
    ...content,
    id: row.id,
    kind: "draft",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    // Older rows predate migration 002, so this may be undefined.
    generatedRenders: Array.isArray(row.generated_renders) ? row.generated_renders : [],
  };
}

/** Extract the JSON column content from a project content object. */
export function extractRoomParameters(
  content: RoomProjectContent,
): RoomParametersJson {
  return {
    roomType: content.roomType,
    dimensions: {
      widthM: content.dimensions.widthM,
      lengthM: content.dimensions.lengthM,
      ceilingHeightM: content.dimensions.ceilingHeightM,
    },
    openings: {
      doors: content.openings.doors,
      windows: content.openings.windows,
    },
    naturalLight: content.naturalLight,
    existingFurniture: content.existingFurniture,
    constraints: [...content.constraints],
    style: {
      styleId: content.style.styleId,
      colorPreferences: content.style.colorPreferences,
      preferredFurniture: content.style.preferredFurniture,
      budgetTier: content.style.budgetTier,
      additionalInstructions: content.style.additionalInstructions,
    },
  };
}

/** Build the insert payload for a new project. */
export function mapContentToInsert(
  content: RoomProjectContent,
  userId: string,
  options: {
    preparedPrompt?: unknown;
    photoPath?: string | null;
    /** Compressed AI renders to store with the project. */
    generatedRenders?: unknown[];
  } = {},
): ProjectInsert {
  return {
    user_id: userId,
    name: content.name.trim(),
    room_type: content.roomType,
    style: content.style.styleId,
    status: "draft",
    room_parameters: extractRoomParameters(content),
    prepared_prompt: options.preparedPrompt ?? null,
    original_photo_path: options.photoPath ?? null,
    generated_renders: options.generatedRenders ?? [],
  };
}

/** File extension for a MIME type, defaulting to jpg. */
export function extensionForMimeType(mimeType: string): "jpg" | "png" | "webp" {
  const normalized = mimeType.toLowerCase();

  if (normalized === "image/png") return "png";
  if (normalized === "image/webp") return "webp";
  return "jpg";
}

/**
 * Storage object path for a project photo.
 *
 * The leading folder **must** be the user id: the Storage RLS policy in
 * `001_initial_schema.sql` compares the first path segment with `auth.uid()`,
 * so any other layout would be rejected by the database.
 */
export function buildPhotoPath(
  userId: string,
  projectId: string,
  mimeType: string,
): string {
  return `${userId}/${projectId}.${extensionForMimeType(mimeType)}`;
}

/** Convert a data URL into a Blob suitable for `storage.upload()`. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIndex = dataUrl.indexOf(",");

  if (commaIndex === -1) {
    throw new Error("Not a valid data URL.");
  }

  const header = dataUrl.slice(0, commaIndex);
  const payload = dataUrl.slice(commaIndex + 1);
  const mimeMatch = /data:([^;]+);/.exec(header);
  const mimeType = mimeMatch?.[1] ?? "image/jpeg";

  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type: mimeType });
}
