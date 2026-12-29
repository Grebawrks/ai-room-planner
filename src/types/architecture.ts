/**
 * Architectural domain model for the room designer.
 *
 * Units: every length is expressed in **metres**, areas in square metres and
 * volumes in cubic metres. This is the user-facing model.
 *
 * Phase 1 ships a separate layout engine that works in whole centimetres
 * (`src/domain/layout/*`). The two models stay apart on purpose: converting
 * silently between them is a classic source of factor-of-100 bugs.
 */

/** Room types supported by the designer. "other" covers anything unusual. */
export const ROOM_TYPE_IDS = [
  "living-room",
  "bedroom",
  "kitchen",
  "bathroom",
  "office",
  "other",
] as const;

export type RoomTypeId = (typeof ROOM_TYPE_IDS)[number];

/** The seven interior styles offered in step 3. */
export const STYLE_IDS = [
  "modern",
  "minimalist",
  "scandinavian",
  "industrial",
  "luxury",
  "classic",
  "japandi",
] as const;

export type StyleId = (typeof STYLE_IDS)[number];

/** How much daylight the room receives. */
export const NATURAL_LIGHT_LEVELS = ["low", "medium", "high"] as const;

export type NaturalLightLevel = (typeof NATURAL_LIGHT_LEVELS)[number];

/** Spending bracket, used later to filter catalogue suggestions and prompts. */
export const BUDGET_TIERS = ["economy", "mid-range", "premium"] as const;

export type BudgetTier = (typeof BUDGET_TIERS)[number];

/**
 * Physical conditions the plan must respect. Stored as a set of ids rather than
 * free text so the rules layer and the prompt builder can branch on them.
 */
export const STRUCTURAL_CONSTRAINT_IDS = [
  "radiator",
  "sloped-ceiling",
  "load-bearing-wall",
  "low-ceiling",
  "column",
  "none",
] as const;

export type StructuralConstraintId = (typeof STRUCTURAL_CONSTRAINT_IDS)[number];

/** Where a project came from: a seeded sample or something the user saved. */
export type ProjectKind = "demo" | "draft";

/** Floor plan dimensions. Ceiling height is optional (unknown rooms exist). */
export interface RoomDimensions {
  widthM: number;
  lengthM: number;
  /** `null` when the user did not measure it. */
  ceilingHeightM: number | null;
}

/** Counts of structural openings. */
export interface RoomOpenings {
  doors: number;
  windows: number;
}

/**
 * An uploaded reference photo.
 *
 * The binary is downscaled in the browser and kept as a data URL so a draft
 * survives a page reload without a backend. `widthPx`/`heightPx` describe the
 * stored image, not the original file.
 */
export interface RoomPhoto {
  fileName: string;
  mimeType: string;
  /** Size of the original file the user selected, in bytes. */
  originalSizeBytes: number;
  dataUrl: string;
  widthPx: number;
  heightPx: number;
}

/** Style and material preferences collected in step 3. */
export interface StylePreferences {
  styleId: StyleId;
  /** Free text: colours the user likes or wants to avoid. */
  colorPreferences: string;
  /** Comma separated list of furniture the user already owns or wants. */
  preferredFurniture: string;
  budgetTier: BudgetTier;
  /** Anything else the designer should know. */
  additionalInstructions: string;
}

/**
 * Everything a project is made of, before it is stored.
 * This is also the shape the wizard edits.
 */
export interface RoomProjectContent {
  name: string;
  roomType: RoomTypeId;
  dimensions: RoomDimensions;
  openings: RoomOpenings;
  naturalLight: NaturalLightLevel;
  /** Existing furniture that must stay in the room. */
  existingFurniture: string;
  constraints: StructuralConstraintId[];
  style: StylePreferences;
  photo: RoomPhoto | null;
}

/** A persisted project. */
export interface RoomProject extends RoomProjectContent {
  id: string;
  kind: ProjectKind;
  /** ISO-8601 timestamp. */
  createdAt: string;
  /** ISO-8601 timestamp. */
  updatedAt: string;
  /**
   * AI redesigns saved with this project, newest first.
   *
   * Typed loosely here (`unknown[]`) to keep this module free of a dependency on
   * the AI layer. `src/lib/storage/renderStorage.ts` narrows the entries to
   * `GeneratedRender` when they are read back.
   */
  generatedRenders?: unknown[];
}

/** Severity used by both field validation and preliminary spatial checks. */
export type NoteSeverity = "error" | "warning" | "info";

/**
 * One preliminary architectural observation.
 *
 * These are *sanity checks*, not a certified architectural assessment.
 */
export interface SpatialNote {
  /** Stable id so the UI can key lists and tests can assert on it. */
  id: string;
  severity: NoteSeverity;
  title: string;
  detail: string;
}

/** A field-level validation problem, keyed by the dotted path of the field. */
export interface ValidationIssue {
  /** e.g. `dimensions.widthM` */
  path: string;
  message: string;
}

/** The five designer steps, in order. */
export const DESIGNER_STEPS = [
  {
    id: "photo",
    title: "Photo",
    description: "Reference image",
  },
  {
    id: "parameters",
    title: "Room",
    description: "Size and structure",
  },
  {
    id: "style",
    title: "Style",
    description: "Materials and budget",
  },
  {
    id: "review",
    title: "Review",
    description: "Summary and checks",
  },
  {
    id: "save",
    title: "Save",
    description: "Store the draft",
  },
] as const;

export type DesignerStepId = (typeof DESIGNER_STEPS)[number]["id"];

/** Index of a step in `DESIGNER_STEPS`. */
export type DesignerStepIndex = 0 | 1 | 2 | 3 | 4;

/** A blank project used when the wizard starts without a saved draft. */
export function createEmptyProjectContent(): RoomProjectContent {
  return {
    name: "",
    roomType: "living-room",
    dimensions: {
      widthM: 4,
      lengthM: 5,
      ceilingHeightM: 2.6,
    },
    openings: {
      doors: 1,
      windows: 2,
    },
    naturalLight: "medium",
    existingFurniture: "",
    constraints: [],
    style: {
      styleId: "scandinavian",
      colorPreferences: "",
      preferredFurniture: "",
      budgetTier: "mid-range",
      additionalInstructions: "",
    },
    photo: null,
  };
}
