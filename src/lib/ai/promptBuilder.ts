import { getInteriorStyle } from "@/data/interiorStyles";
import {
  getBudgetTier,
  getNaturalLight,
  getRoomType,
  getStructuralConstraint,
} from "@/data/roomCatalog";
import { getIntensity, getRedesignMode } from "@/data/studioModes";
import type { RedesignMode, StructureIntensity } from "@/types/studio";
import {
  calculateFloorArea,
  calculateVolume,
  countFurnitureItems,
} from "@/lib/architecture/validation";
import type { RoomProjectContent } from "@/types/architecture";

/**
 * Converts a configured room into a structured prompt payload.
 *
 * ## Why a structured payload and not a string
 *
 * Phase 4 will call an image-generation API. Different providers want different
 * shapes: one takes `{prompt, negativePrompt}`, another takes a weighted token
 * array, another wants JSON. Building the *data* now and rendering it to a
 * string last means the provider choice stays open. `renderPromptText` exists
 * only for the preview panel in step 5.
 *
 * Nothing here calls a network or requires an API key.
 */

/** A single weighted concept, e.g. `{ text: "warm oak", weight: 1.2 }`. */
export interface PromptWeight {
  text: string;
  weight: number;
}

/** Options that describe *how* to redesign, as opposed to *what* the room is. */
export interface StudioPromptOptions {
  mode: RedesignMode;
  intensity: StructureIntensity;
  /** Locks walls, windows, doors, ceiling, camera angle and perspective. */
  structureLock: boolean;
}

/** What every redesign mode asks the model to do, and to leave alone. */
export interface StudioPromptSection {
  mode: RedesignMode;
  modeLabel: string;
  modeInstruction: string;
  preserveInstruction: string;
  intensity: StructureIntensity;
  intensityLabel: string;
  intensityInstruction: string;
  structureLock: boolean;
  /** Rendered structure-lock rule, or `null` when the lock is off. */
  structureLockRule: string | null;
}

export interface PromptPayload {
  /** Bumped when the shape changes, so stored drafts can be migrated. */
  schemaVersion: 1;
  subject: string;
  room: {
    type: string;
    typeLabel: string;
    widthM: number;
    lengthM: number;
    ceilingHeightM: number | null;
    floorAreaM2: number;
    volumeM3: number | null;
    doors: number;
    windows: number;
    naturalLight: string;
    naturalLightLabel: string;
  };
  style: {
    id: string;
    label: string;
    summary: string;
    palette: Array<{ name: string; hex: string }>;
    materials: string[];
    lighting: string;
    keywords: string[];
  };
  constraints: Array<{ id: string; label: string; description: string }>;
  budget: { id: string; label: string; description: string };
  furniture: {
    wanted: string[];
    existing: string[];
    totalCount: number;
  };
  /** Free text from the user, already trimmed. Omitted when empty. */
  userNotes?: {
    colors?: string;
    additional?: string;
  };
  /** What the model should avoid. */
  negativePrompt: string[];
  /** True when a reference photo exists and should be used as img2img input. */
  usesReferenceImage: boolean;
  /**
   * Redesign instructions. Present only when the caller supplied studio
   * options; omitted for the plain architectural summary used by the project
   * record, so stored payloads stay small and backward compatible.
   */
  studio?: StudioPromptSection;
  /** The rendered single-string prompt, for providers that take plain text. */
  promptText: string;
  negativePromptText: string;
}

const BASE_NEGATIVE_PROMPT = [
  "architectural blueprint",
  "floor plan diagram",
  "text",
  "watermark",
  "logo",
  "signature",
  "distorted perspective",
  "impossible geometry",
  "extra furniture floating",
  "cluttered",
  "oversaturated colors",
  "low resolution",
  "blurry",
  "cartoon",
  "3d render artifacts",
] as const;

/** Split a comma/newline separated furniture list into clean entries. */
function parseList(raw: string): string[] {
  return raw
    .split(/[,\n;]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, 20);
}

/**
 * Build the payload for one project.
 *
 * Deterministic: the same content always produces the same payload, which makes
 * it testable and lets the preview panel be trusted as a real preview.
 */
export function buildPromptPayload(
  content: RoomProjectContent,
  options?: StudioPromptOptions,
): PromptPayload {
  const roomType = getRoomType(content.roomType);
  const style = getInteriorStyle(content.style.styleId);
  const budget = getBudgetTier(content.style.budgetTier);
  const light = getNaturalLight(content.naturalLight);

  const floorAreaM2 = calculateFloorArea(content.dimensions);
  const volumeM3 = calculateVolume(content.dimensions);

  const constraints = content.constraints
    .filter((id) => id !== "none")
    .map((id) => {
      const definition = getStructuralConstraint(id);
      return {
        id: definition.id,
        label: definition.label,
        description: definition.description,
      };
    });

  const wanted = parseList(content.style.preferredFurniture);
  const existing = parseList(content.existingFurniture);

  const negativePrompt = [
    ...BASE_NEGATIVE_PROMPT,
    ...constraintNegativeKeywords(content.constraints),
  ];

  const payload: Omit<PromptPayload, "promptText" | "negativePromptText"> = {
    schemaVersion: 1,
    subject: `Interior photograph of a ${style.label.toLowerCase()} ${roomType.label.toLowerCase()}`,
    room: {
      type: roomType.id,
      typeLabel: roomType.label,
      widthM: content.dimensions.widthM,
      lengthM: content.dimensions.lengthM,
      ceilingHeightM: content.dimensions.ceilingHeightM,
      floorAreaM2,
      volumeM3,
      doors: content.openings.doors,
      windows: content.openings.windows,
      naturalLight: light.id,
      naturalLightLabel: light.label,
    },
    style: {
      id: style.id,
      label: style.label,
      summary: style.summary,
      palette: style.palette.map((entry) => ({ name: entry.name, hex: entry.hex })),
      materials: [...style.signatureMaterials],
      lighting: style.lighting,
      keywords: [...style.promptKeywords],
    },
    constraints,
    budget: {
      id: budget.id,
      label: budget.label,
      description: budget.description,
    },
    furniture: {
      wanted,
      existing,
      totalCount: wanted.length + existing.length,
    },
    negativePrompt: [...negativePrompt],
    usesReferenceImage: content.photo !== null,
    ...(options ? { studio: buildStudioSection(options) } : {}),
  };

  const userNotes: NonNullable<PromptPayload["userNotes"]> = {};
  const colors = content.style.colorPreferences.trim();
  const additional = content.style.additionalInstructions.trim();

  if (colors.length > 0) userNotes.colors = colors;
  if (additional.length > 0) userNotes.additional = additional;

  const finalPayload =
    Object.keys(userNotes).length > 0 ? { ...payload, userNotes } : payload;

  const promptText = renderPromptText(finalPayload);

  return {
    ...finalPayload,
    promptText,
    negativePromptText: negativePrompt.join(", "),
  };
}

/**
 * The structure-lock rule.
 *
 * This is the single most important sentence in the prompt: without it the
 * model happily invents new windows, moves walls, or changes the camera angle,
 * which makes the render useless as a design reference for the real room.
 */
export const STRUCTURE_LOCK_RULE =
  "STRUCTURE LOCK: preserve the exact architecture of the photographed room. " +
  "Do not move, add, remove or resize walls, windows, doors or the ceiling. " +
  "Keep the same camera position, focal length, framing, vanishing points and perspective. " +
  "The result must look like the same photograph with a new interior, not a different room.";

/** Build the mode/intensity/lock section from the studio options. */
export function buildStudioSection(options: StudioPromptOptions): StudioPromptSection {
  const mode = getRedesignMode(options.mode);
  const intensity = getIntensity(options.intensity);

  return {
    mode: mode.id,
    modeLabel: mode.label,
    modeInstruction: mode.promptInstruction,
    preserveInstruction: mode.preserveInstruction,
    intensity: intensity.id,
    intensityLabel: intensity.label,
    intensityInstruction: intensity.promptInstruction,
    structureLock: options.structureLock,
    structureLockRule: options.structureLock ? STRUCTURE_LOCK_RULE : null,
  };
}

/** Extra negative terms implied by structural constraints. */
function constraintNegativeKeywords(
  constraints: RoomContentConstraints,
): string[] {
  const keywords: string[] = [];

  if (constraints.includes("sloped-ceiling")) {
    keywords.push("full-height wardrobe on the sloped wall");
  }
  if (constraints.includes("radiator")) {
    keywords.push("sofa blocking a radiator");
  }
  if (constraints.includes("column")) {
    keywords.push("furniture overlapping a structural column");
  }
  if (constraints.includes("low-ceiling")) {
    keywords.push("oversized pendant light");
  }

  return keywords;
}

type RoomContentConstraints = RoomProjectContent["constraints"];

/**
 * Render the payload as one readable prompt string.
 *
 * Sentences are ordered the way image models weight them: subject first, then
 * space, then style, then detail. Later text has less influence, so the room
 * description goes near the front.
 */
export function renderPromptText(
  payload: Omit<PromptPayload, "promptText" | "negativePromptText">,
): string {
  const parts: string[] = [];

  parts.push(payload.subject + ".");

  const { room } = payload;
  const spaceBits: string[] = [
    `Roughly ${room.widthM} m by ${room.lengthM} m`,
  ];

  if (room.ceilingHeightM !== null) {
    spaceBits.push(`${room.ceilingHeightM} m ceiling`);
  }

  spaceBits.push(`about ${room.floorAreaM2} m² of floor`);
  spaceBits.push(`${room.windows} window${room.windows === 1 ? "" : "s"}`);
  spaceBits.push(`${room.naturalLightLabel.toLowerCase()} natural light`);

  parts.push(`${spaceBits.join(", ")}.`);

  parts.push(
    `Palette: ${payload.style.palette
      .map((entry) => `${entry.name.toLowerCase()} ${entry.hex}`)
      .join(", ")}.`,
  );

  parts.push(`Materials: ${payload.style.materials.join(", ")}.`);
  parts.push(`Lighting: ${payload.style.lighting}`);
  parts.push(`Mood: ${payload.style.keywords.join(", ")}.`);

  if (payload.furniture.wanted.length > 0) {
    parts.push(`Furniture: ${payload.furniture.wanted.join(", ")}.`);
  }

  if (payload.furniture.existing.length > 0) {
    parts.push(`Keep the existing ${payload.furniture.existing.join(", ")}.`);
  }

  if (payload.constraints.length > 0) {
    parts.push(
      `Respect these fixed conditions: ${payload.constraints
        .map((constraint) => constraint.label.toLowerCase())
        .join(", ")}.`,
    );
  }

  parts.push(`Budget level: ${payload.budget.label.toLowerCase()}.`);

  if (payload.userNotes?.colors) {
    parts.push(`Colour notes: ${payload.userNotes.colors}.`);
  }

  if (payload.userNotes?.additional) {
    parts.push(`Additional requirements: ${payload.userNotes.additional}`);
  }

  // The redesign instructions come last but carry the most weight for image
  // editing: they say what to change and, critically, what to leave alone.
  if (payload.studio) {
    parts.push(renderStudioSection(payload.studio));
  }

  parts.push(
    usesReference(payload)
      ? "Match the geometry and proportions of the reference photo."
      : "Photorealistic interior, eye-level wide shot from the doorway.",
  );

  return parts.join(" ");
}

/** Render the mode, intensity and structure-lock instructions as sentences. */
export function renderStudioSection(studio: StudioPromptSection): string {
  const parts: string[] = [];

  parts.push(`TASK (${studio.modeLabel}): ${studio.modeInstruction}`);
  parts.push(`INTENSITY (${studio.intensityLabel}): ${studio.intensityInstruction}`);
  parts.push(studio.preserveInstruction);

  if (studio.structureLockRule) {
    parts.push(studio.structureLockRule);
  }

  return parts.join(" ");
}

function usesReference(payload: { usesReferenceImage: boolean }): boolean {
  return payload.usesReferenceImage;
}

/** Convenience helper for tests and callers that only need the text. */
export function buildPromptText(content: RoomProjectContent): string {
  return buildPromptPayload(content).promptText;
}

/**
 * Structure-lock sentence for *image-editing* models.
 *
 * The Gemini prompt can afford a long paragraph. Instruction-driven editors
 * (FLUX.1 Kontext, Qwen-Image-Edit) weight the first and last clauses most, and
 * a long prompt makes them drift: they start inventing a new room instead of
 * editing the photographed one. This sentence is therefore shorter and more
 * imperative than `STRUCTURE_LOCK_RULE`, and names every element explicitly
 * because "keep the structure" alone is too vague for them.
 */
export const IMAGE_EDIT_STRUCTURE_LOCK =
  "STRICT: keep this exact room. Do not change walls, windows, doors, ceiling, " +
  "floor shape, camera angle or perspective. Only replace furniture, finishes " +
  "and decor.";

/** Hard ceiling for the image-edit prompt, in characters. */
export const IMAGE_EDIT_PROMPT_MAX_CHARS = 900;

/** Shorten a list to at most `max` entries without mutating the source. */
function take<T>(items: readonly T[], max: number): T[] {
  return items.slice(0, max);
}

/**
 * Render the payload as a short, photorealistic edit instruction.
 *
 * Used for image-to-image providers. Differences from `renderPromptText` are
 * deliberate:
 *
 *  - **Shorter.** Editors lose the original image when the prompt rambles.
 *  - **Imperative.** "Redesign the interior…" beats "Interior photograph of…".
 *  - **Structure first and last.** Both ends of the prompt carry the most
 *    weight, so the lock is stated up front and repeated as a final constraint.
 *  - **No measurements.** A model cannot measure a photo, and a wrong dimension
 *    encourages it to enlarge the room.
 */
export function buildImageEditPrompt(payload: PromptPayload): string {
  const parts: string[] = [];

  const styleLabel = payload.style.label.toLowerCase();
  const roomLabel = payload.room.typeLabel.toLowerCase();

  const lock = payload.studio?.structureLockRule ? IMAGE_EDIT_STRUCTURE_LOCK : null;

  parts.push(lock ?? `Edit this ${roomLabel} photo into a ${styleLabel} ${roomLabel}.`);

  parts.push(
    payload.studio
      ? payload.studio.modeInstruction
      : `Redesign the interior in a ${styleLabel} style, keeping the architecture intact.`,
  );

  parts.push(
    `Palette: ${take(payload.style.palette, 4)
      .map((entry) => `${entry.name.toLowerCase()} ${entry.hex}`)
      .join(", ")}.`,
  );

  parts.push(`Materials: ${take(payload.style.materials, 4).join(", ")}.`);

  if (payload.furniture.wanted.length > 0) {
    parts.push(`Furniture: ${take(payload.furniture.wanted, 6).join(", ")}.`);
  }

  if (payload.furniture.existing.length > 0) {
    parts.push(`Keep: ${take(payload.furniture.existing, 4).join(", ")}.`);
  }

  parts.push(`Lighting: ${payload.style.lighting}`);

  if (payload.studio) {
    parts.push(payload.studio.intensityInstruction);
  }

  if (payload.userNotes?.colors) {
    parts.push(`Colours: ${payload.userNotes.colors}.`);
  }

  parts.push(
    "Photorealistic interior photograph, natural shadows, true-to-life materials and scale, no text or watermark.",
  );

  // Repeated last on purpose: trailing tokens carry weight in diffusion prompts.
  if (lock) parts.push(lock);

  return parts.join(" ").slice(0, IMAGE_EDIT_PROMPT_MAX_CHARS).trim();
}

/** Number of furniture pieces the payload will mention. */
export function promptFurnitureCount(content: RoomProjectContent): number {
  return (
    countFurnitureItems(content.style.preferredFurniture) +
    countFurnitureItems(content.existingFurniture)
  );
}
