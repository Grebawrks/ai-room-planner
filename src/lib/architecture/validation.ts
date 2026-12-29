import type {
  BudgetTier,
  DesignerStepId,
  NaturalLightLevel,
  RoomDimensions,
  RoomOpenings,
  RoomProjectContent,
  RoomTypeId,
  SpatialNote,
  StructuralConstraintId,
  StyleId,
  ValidationIssue,
} from "@/types/architecture";
import { ROOM_TYPE_IDS, STYLE_IDS } from "@/types/architecture";

/**
 * Reusable architectural validation and preliminary spatial checks.
 *
 * Two separate concerns live here on purpose:
 *
 * 1. `validate*` functions answer "is this input usable?" and block the wizard.
 * 2. `runSpatialChecks` answers "is this room sensible?" and produces advisory
 *    notes only. A note must never block the user from saving a draft.
 *
 * Nothing in this module is a certified architectural assessment. The wording
 * of every note keeps that clear, because a student project should not imply
 * professional sign-off.
 */

// --- Absolute limits -------------------------------------------------------
// Generous on purpose: enough to catch typos and unit mistakes (entering
// centimetres into a metre field) without rejecting unusual real rooms.

export const MIN_ROOM_DIMENSION_M = 1.2;
export const MAX_ROOM_DIMENSION_M = 30;

export const MIN_CEILING_HEIGHT_M = 2.0;
export const MAX_CEILING_HEIGHT_M = 6.0;

export const MIN_DOORS = 0;
export const MAX_DOORS = 10;

export const MIN_WINDOWS = 0;
export const MAX_WINDOWS = 20;

export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 80;

/** One-line reminder shown under the dimension inputs. */
export const MAX_DIMENSION_HINT = `Enter metres, not centimetres. Accepted range: ${MIN_ROOM_DIMENSION_M}-${MAX_ROOM_DIMENSION_M} m per side.`;

/**
 * Smallest floor area per room type, in square metres.
 *
 * These are practical comfort thresholds, not legal minimums. A bedroom under
 * ~7 m² cannot hold a bed, storage and a usable circulation path at the same
 * time.
 */
export const MIN_AREA_M2_BY_ROOM_TYPE: Record<RoomTypeId, number> = {
  "living-room": 10,
  bedroom: 7,
  kitchen: 5,
  bathroom: 2.5,
  office: 4,
  other: 2,
};

/** Below this headroom, tall furniture and ceiling lights become a problem. */
export const LOW_CEILING_M = 2.4;

/** Round to two decimals so 3.0000000004 does not leak into the UI. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Floor area in square metres. Returns 0 when a dimension is not a number. */
export function calculateFloorArea(dimensions: RoomDimensions): number {
  const { widthM, lengthM } = dimensions;

  if (!Number.isFinite(widthM) || !Number.isFinite(lengthM)) return 0;
  if (widthM <= 0 || lengthM <= 0) return 0;

  return round2(widthM * lengthM);
}

/**
 * Volume in cubic metres, or `null` when the ceiling height is unknown.
 * Callers must handle `null` rather than showing a misleading zero.
 */
export function calculateVolume(dimensions: RoomDimensions): number | null {
  if (dimensions.ceilingHeightM === null) return null;

  const area = calculateFloorArea(dimensions);
  if (area === 0) return null;

  return round2(area * dimensions.ceilingHeightM);
}

/** Wall perimeter in metres, useful for estimating paint or skirting. */
export function calculatePerimeter(dimensions: RoomDimensions): number {
  const { widthM, lengthM } = dimensions;

  if (!Number.isFinite(widthM) || !Number.isFinite(lengthM)) return 0;
  if (widthM <= 0 || lengthM <= 0) return 0;

  return round2(2 * (widthM + lengthM));
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

/** Validate the three room dimensions. */
export function validateDimensions(dimensions: RoomDimensions): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!isPositiveNumber(dimensions.widthM)) {
    issues.push({ path: "dimensions.widthM", message: "Width must be a number above 0." });
  } else if (dimensions.widthM < MIN_ROOM_DIMENSION_M) {
    issues.push({
      path: "dimensions.widthM",
      message: `Width must be at least ${MIN_ROOM_DIMENSION_M} m.`,
    });
  } else if (dimensions.widthM > MAX_ROOM_DIMENSION_M) {
    issues.push({
      path: "dimensions.widthM",
      message: `Width must be at most ${MAX_ROOM_DIMENSION_M} m. Check that you are entering metres, not centimetres.`,
    });
  }

  if (!isPositiveNumber(dimensions.lengthM)) {
    issues.push({ path: "dimensions.lengthM", message: "Length must be a number above 0." });
  } else if (dimensions.lengthM < MIN_ROOM_DIMENSION_M) {
    issues.push({
      path: "dimensions.lengthM",
      message: `Length must be at least ${MIN_ROOM_DIMENSION_M} m.`,
    });
  } else if (dimensions.lengthM > MAX_ROOM_DIMENSION_M) {
    issues.push({
      path: "dimensions.lengthM",
      message: `Length must be at most ${MAX_ROOM_DIMENSION_M} m. Check that you are entering metres, not centimetres.`,
    });
  }

  // Ceiling height is optional, but a provided value must be sane.
  const ceiling = dimensions.ceilingHeightM;
  if (ceiling !== null) {
    if (!isPositiveNumber(ceiling)) {
      issues.push({
        path: "dimensions.ceilingHeightM",
        message: "Ceiling height must be a number above 0, or left empty.",
      });
    } else if (ceiling < MIN_CEILING_HEIGHT_M) {
      issues.push({
        path: "dimensions.ceilingHeightM",
        message: `Ceiling height below ${MIN_CEILING_HEIGHT_M} m is not a habitable room.`,
      });
    } else if (ceiling > MAX_CEILING_HEIGHT_M) {
      issues.push({
        path: "dimensions.ceilingHeightM",
        message: `Ceiling height above ${MAX_CEILING_HEIGHT_M} m looks like a unit mistake.`,
      });
    }
  }

  return issues;
}

/** Validate the door and window counts. */
export function validateOpenings(openings: RoomOpenings): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!isIntegerInRange(openings.doors, MIN_DOORS, MAX_DOORS)) {
    issues.push({
      path: "openings.doors",
      message: `Doors must be a whole number between ${MIN_DOORS} and ${MAX_DOORS}.`,
    });
  }

  if (!isIntegerInRange(openings.windows, MIN_WINDOWS, MAX_WINDOWS)) {
    issues.push({
      path: "openings.windows",
      message: `Windows must be a whole number between ${MIN_WINDOWS} and ${MAX_WINDOWS}.`,
    });
  }

  return issues;
}

/** Validate the name field. */
export function validateName(name: string): ValidationIssue[] {
  const trimmed = name.trim();

  if (trimmed.length === 0) {
    return [{ path: "name", message: "Give the project a name." }];
  }

  if (trimmed.length < MIN_NAME_LENGTH) {
    return [
      { path: "name", message: `The name needs at least ${MIN_NAME_LENGTH} characters.` },
    ];
  }

  if (trimmed.length > MAX_NAME_LENGTH) {
    return [
      { path: "name", message: `The name must be ${MAX_NAME_LENGTH} characters or fewer.` },
    ];
  }

  return [];
}

function isRoomTypeId(value: string): value is RoomTypeId {
  return (ROOM_TYPE_IDS as readonly string[]).includes(value);
}

function isStyleId(value: string): value is StyleId {
  return (STYLE_IDS as readonly string[]).includes(value);
}

/**
 * Validate the whole project content.
 *
 * Returns every issue at once so the wizard can mark all invalid fields in a
 * single pass instead of making the user fix one field per attempt.
 */
export function validateProjectContent(content: RoomProjectContent): ValidationIssue[] {
  const issues: ValidationIssue[] = [
    ...validateName(content.name),
    ...validateDimensions(content.dimensions),
    ...validateOpenings(content.openings),
  ];

  if (!isRoomTypeId(content.roomType)) {
    issues.push({ path: "roomType", message: "Choose a room type." });
  }

  if (!isStyleId(content.style.styleId)) {
    issues.push({ path: "style.styleId", message: "Choose an interior style." });
  }

  if (content.style.colorPreferences.length > 300) {
    issues.push({
      path: "style.colorPreferences",
      message: "Colour preferences must be 300 characters or fewer.",
    });
  }

  if (content.style.preferredFurniture.length > 500) {
    issues.push({
      path: "style.preferredFurniture",
      message: "Furniture list must be 500 characters or fewer.",
    });
  }

  if (content.style.additionalInstructions.length > 1000) {
    issues.push({
      path: "style.additionalInstructions",
      message: "Additional instructions must be 1000 characters or fewer.",
    });
  }

  if (content.existingFurniture.length > 500) {
    issues.push({
      path: "existingFurniture",
      message: "Existing furniture must be 500 characters or fewer.",
    });
  }

  return issues;
}

/** Group issues by field path for direct lookup in the UI. */
export function groupIssuesByPath(
  issues: readonly ValidationIssue[],
): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};

  for (const issue of issues) {
    (grouped[issue.path] ??= []).push(issue.message);
  }

  return grouped;
}

/** Which step owns a given field path, so the wizard can jump to the problem. */
export function stepForPath(path: string): DesignerStepId {
  if (path.startsWith("style.")) return "style";
  if (path === "name") return "save";
  return "parameters";
}

/** Count how many furniture items a comma or newline separated list contains. */
export function countFurnitureItems(raw: string): number {
  return raw
    .split(/[,\n;]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0).length;
}

/**
 * Preliminary architectural sanity checks.
 *
 * These are advisory notes for the user, clearly framed as preliminary. They do
 * not block saving and they are not a substitute for an architect.
 */
export function runSpatialChecks(content: RoomProjectContent): SpatialNote[] {
  const notes: SpatialNote[] = [];
  const area = calculateFloorArea(content.dimensions);
  const volume = calculateVolume(content.dimensions);
  const minArea = MIN_AREA_M2_BY_ROOM_TYPE[content.roomType];
  const furnitureCount =
    countFurnitureItems(content.style.preferredFurniture) +
    countFurnitureItems(content.existingFurniture);

  if (area > 0 && area < minArea) {
    notes.push({
      id: "area-below-typical",
      severity: "warning",
      title: "Floor area below the typical minimum",
      detail: `At ${area} m² this room is under the ${minArea} m² usually needed for a ${
        content.roomType.replace("-", " ")
      }. Expect tight circulation, and consider fewer or smaller pieces.`,
    });
  }

  if (content.openings.windows === 0) {
    notes.push({
      id: "no-windows",
      severity: "warning",
      title: "No windows entered",
      detail:
        "With no window there is no natural light or cross ventilation. If the room really has none, plan for mechanical ventilation and artificial lighting.",
    });
  }

  if (content.openings.doors === 0) {
    notes.push({
      id: "no-doors",
      severity: "warning",
      title: "No doors entered",
      detail:
        "Every habitable room needs at least one entrance. Add the door count so circulation space can be planned.",
    });
  }

  if (
    content.dimensions.ceilingHeightM !== null &&
    content.dimensions.ceilingHeightM < LOW_CEILING_M
  ) {
    notes.push({
      id: "low-ceiling",
      severity: "warning",
      title: "Low ceiling",
      detail: `At ${content.dimensions.ceilingHeightM} m the ceiling is under ${LOW_CEILING_M} m. Avoid tall wardrobes and pendants that hang into the walking line.`,
    });
  }

  if (content.constraints.includes("sloped-ceiling")) {
    notes.push({
      id: "sloped-ceiling",
      severity: "info",
      title: "Sloped ceiling noted",
      detail:
        "Tall storage placed against the low side will not fit. Keep low furniture on the sloping wall and full height at the ridge.",
    });
  }

  if (content.constraints.includes("radiator")) {
    notes.push({
      id: "radiator",
      severity: "info",
      title: "Keep radiators clear",
      detail:
        "Leave roughly 10 cm in front of each radiator so heat can circulate, and avoid deep sofas placed directly against them.",
    });
  }

  if (content.constraints.includes("load-bearing-wall")) {
    notes.push({
      id: "load-bearing-wall",
      severity: "info",
      title: "Load-bearing wall",
      detail:
        "This wall cannot be removed or opened up. Treat it as fixed geometry when planning the layout.",
    });
  }

  if (content.constraints.includes("column")) {
    notes.push({
      id: "column",
      severity: "info",
      title: "Column inside the room",
      detail:
        "A free-standing column interrupts the floor plan. Place furniture around it rather than in front of it.",
    });
  }

  // Rough circulation budget: about 1 m² of clear floor per door, plus 15% of
  // the total area kept permanently free for walking.
  if (area > 0) {
    const circulationBudget = area * 0.15;
    const furnitureBudget = area - circulationBudget;

    if (furnitureCount > 0 && furnitureCount * 1.4 > furnitureBudget) {
      notes.push({
        id: "furniture-density",
        severity: "warning",
        title: "Furniture list may be too dense",
        detail: `${furnitureCount} pieces in ${area} m² leaves under ${
          round2(circulationBudget)
        } m² for circulation. Consider removing an item or two.`,
      });
    }
  }

  if (content.naturalLight === "low" && content.openings.windows >= 3) {
    notes.push({
      id: "light-mismatch",
      severity: "info",
      title: "Light level and window count disagree",
      detail:
        "Three or more windows usually provide medium to high daylight. Check the natural light setting, or note that the windows face north.",
    });
  }

  if (volume !== null && volume > 0 && volume < 15) {
    notes.push({
      id: "small-volume",
      severity: "info",
      title: "Small enclosed volume",
      detail: `At ${volume} m³ the room will heat quickly but feel enclosed. Mirrors and light colours help.`,
    });
  }

  if (content.dimensions.ceilingHeightM === null) {
    notes.push({
      id: "ceiling-missing",
      severity: "info",
      title: "Ceiling height not provided",
      detail:
        "Without a ceiling height the volume cannot be calculated and tall furniture cannot be checked against headroom.",
    });
  }

  return notes;
}

/** True when the content is complete enough to leave a given step. */
export function canLeaveStep(
  content: RoomProjectContent,
  stepIndex: number,
): { ok: boolean; issues: ValidationIssue[] } {
  // Only the parameters step has hard blockers; photo and style are optional
  // by design so a user can save a rough draft quickly.
  if (stepIndex === 1) {
    const issues = [
      ...validateDimensions(content.dimensions),
      ...validateOpenings(content.openings),
    ];
    return { ok: issues.length === 0, issues };
  }

  return { ok: true, issues: [] };
}

/** Human readable label for a budget tier, used in summaries and prompts. */
export function budgetTierLabel(tier: BudgetTier): string {
  switch (tier) {
    case "economy":
      return "Economy";
    case "premium":
      return "Premium";
    default:
      return "Mid-range";
  }
}

/** Human readable label for a natural light level. */
export function naturalLightLabel(level: NaturalLightLevel): string {
  switch (level) {
    case "low":
      return "Low";
    case "high":
      return "High";
    default:
      return "Medium";
  }
}

/** Human readable label for a structural constraint id. */
export function constraintLabel(id: StructuralConstraintId): string {
  switch (id) {
    case "radiator":
      return "Radiator";
    case "sloped-ceiling":
      return "Sloped ceiling";
    case "load-bearing-wall":
      return "Load-bearing wall";
    case "low-ceiling":
      return "Low ceiling";
    case "column":
      return "Column";
    default:
      return "None";
  }
}
