import type { RedesignMode, StructureIntensity } from "@/types/studio";

/**
 * Presentation and prompt metadata for the four redesign modes.
 *
 * Each mode carries both the UI copy and the instruction text sent to the
 * image model, so the two can never drift apart.
 */

export interface RedesignModeDefinition {
  id: RedesignMode;
  label: string;
  shortLabel: string;
  description: string;
  /** What the model is told to change. */
  promptInstruction: string;
  /** What the model must not change, beyond the structure lock. */
  preserveInstruction: string;
}

export const REDESIGN_MODES: readonly RedesignModeDefinition[] = [
  {
    id: "full-redesign",
    label: "Full Redesign",
    shortLabel: "Redesign",
    description: "A complete new interior: furniture, finishes and styling.",
    promptInstruction:
      "Redesign the interior completely with new furniture, finishes, textiles and styling that match the requested style and palette.",
    preserveInstruction:
      "Keep the room architecture untouched: same wall positions and lengths, same window and door openings and their sizes, same ceiling height, same camera position, framing and perspective.",
  },
  {
    id: "virtual-staging",
    label: "Virtual Staging",
    shortLabel: "Staging",
    description: "Furnish an empty or bare room without changing its shell.",
    promptInstruction:
      "Furnish the empty room with a coherent, realistic furniture layout, rugs, lighting and styling appropriate to the requested style.",
    preserveInstruction:
      "Keep the room shell exactly as photographed: empty walls stay in the same place, floor and ceiling unchanged, all openings and architectural details preserved, same camera position and perspective.",
  },
  {
    id: "materials-paint",
    label: "Materials & Paint",
    shortLabel: "Materials",
    description: "Change only surfaces: paint, flooring, joinery finishes.",
    promptInstruction:
      "Change only the surface finishes: wall paint or wallpaper, flooring, skirting, joinery and worktop materials. Do not add or remove furniture.",
    preserveInstruction:
      "Keep every object, piece of furniture and architectural element exactly where it is. Only the material and colour of surfaces may change. Same camera position and perspective.",
  },
  {
    id: "declutter",
    label: "Declutter",
    shortLabel: "Declutter",
    description: "Remove clutter and tidy the space, keeping what belongs.",
    promptInstruction:
      "Remove clutter, excess objects, cables and visual noise. Tidy and organise what remains, keeping the main furniture in place and improving the sense of space.",
    preserveInstruction:
      "Do not move walls, windows, doors or the ceiling. Keep the main furniture pieces in their current positions. Same camera position, framing and perspective.",
  },
];

const MODES_BY_ID = new Map(REDESIGN_MODES.map((mode) => [mode.id, mode]));

/** Look up a mode, falling back to a full redesign. */
export function getRedesignMode(id: RedesignMode): RedesignModeDefinition {
  return MODES_BY_ID.get(id) ?? REDESIGN_MODES[0];
}

export interface IntensityDefinition {
  id: StructureIntensity;
  label: string;
  description: string;
  promptInstruction: string;
}

export const INTENSITIES: readonly IntensityDefinition[] = [
  {
    id: "subtle",
    label: "Subtle",
    description: "Same character, refined.",
    promptInstruction:
      "Apply a restrained, subtle transformation. Keep existing materials and layout recognisable; change only what is needed.",
  },
  {
    id: "balanced",
    label: "Balanced",
    description: "A clear new direction.",
    promptInstruction:
      "Apply a balanced transformation: a clearly new design direction while remaining practical and true to the room.",
  },
  {
    id: "bold",
    label: "Bold",
    description: "A decisive statement.",
    promptInstruction:
      "Apply a bold, decisive transformation with strong material and colour choices, while keeping the architecture intact.",
  },
];

/** Look up an intensity, falling back to balanced. */
export function getIntensity(id: StructureIntensity): IntensityDefinition {
  return INTENSITIES.find((entry) => entry.id === id) ?? INTENSITIES[1];
}

/** One-line explanation of the structure lock, reused in UI and docs. */
export const STRUCTURE_LOCK_DESCRIPTION =
  "Locks walls, windows, doors, ceiling height, camera angle and perspective so the new design fits the real room.";
