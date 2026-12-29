import type { BudgetTier, RoomTypeId, StructuralConstraintId } from "@/types/architecture";

/**
 * Presentation metadata for the architectural vocabulary.
 *
 * Labels live here instead of inside components so a design team member can
 * rename or translate them in one place.
 */

export interface RoomTypeDefinition {
  id: RoomTypeId;
  label: string;
  description: string;
  /** Typical floor area, used as a gentle hint under the dimension inputs. */
  typicalAreaM2: number;
}

export const ROOM_TYPES: readonly RoomTypeDefinition[] = [
  {
    id: "living-room",
    label: "Living room",
    description: "Main social space with seating and media.",
    typicalAreaM2: 22,
  },
  {
    id: "bedroom",
    label: "Bedroom",
    description: "Sleeping space with storage and circulation.",
    typicalAreaM2: 16,
  },
  {
    id: "kitchen",
    label: "Kitchen",
    description: "Work triangle, appliances and a dining spot.",
    typicalAreaM2: 12,
  },
  {
    id: "bathroom",
    label: "Bathroom",
    description: "Compact sanitary layout with clear access.",
    typicalAreaM2: 5,
  },
  {
    id: "office",
    label: "Office",
    description: "Focused workspace with storage.",
    typicalAreaM2: 10,
  },
  {
    id: "other",
    label: "Other",
    description: "Hallway, studio, utility room or anything unusual.",
    typicalAreaM2: 8,
  },
];

export interface StructuralConstraintDefinition {
  id: StructuralConstraintId;
  label: string;
  description: string;
}

export const STRUCTURAL_CONSTRAINTS: readonly StructuralConstraintDefinition[] = [
  {
    id: "radiator",
    label: "Radiator",
    description: "Wall space that cannot be blocked by furniture.",
  },
  {
    id: "sloped-ceiling",
    label: "Sloped ceiling",
    description: "Usable height drops towards one wall.",
  },
  {
    id: "load-bearing-wall",
    label: "Load-bearing wall",
    description: "Walls that must not be moved or opened up.",
  },
  {
    id: "low-ceiling",
    label: "Low ceiling",
    description: "Under 2.4 m, which limits tall storage.",
  },
  {
    id: "column",
    label: "Column or pillar",
    description: "A fixed obstruction inside the floor plan.",
  },
  {
    id: "none",
    label: "None",
    description: "No structural restrictions to consider.",
  },
];

export interface BudgetTierDefinition {
  id: BudgetTier;
  label: string;
  description: string;
}

export const BUDGET_TIERS: readonly BudgetTierDefinition[] = [
  {
    id: "economy",
    label: "Economy",
    description: "Flat-pack, high-turnover retailers, smart compromises.",
  },
  {
    id: "mid-range",
    label: "Mid-range",
    description: "Solid materials, considered design, mix of new and vintage.",
  },
  {
    id: "premium",
    label: "Premium",
    description: "Custom joinery, designer pieces, high-end finishes.",
  },
];

export interface NaturalLightDefinition {
  id: "low" | "medium" | "high";
  label: string;
  description: string;
}

export const NATURAL_LIGHT_LEVELS: readonly NaturalLightDefinition[] = [
  {
    id: "low",
    label: "Low",
    description: "Basement, north-facing or a single small window.",
  },
  {
    id: "medium",
    label: "Medium",
    description: "Ordinary daylight for most of the day.",
  },
  {
    id: "high",
    label: "High",
    description: "South-facing, wide glazing or a top-floor room.",
  },
];

/** Look up a room type definition by id. */
export function getRoomType(id: RoomTypeId): RoomTypeDefinition {
  return ROOM_TYPES.find((entry) => entry.id === id) ?? ROOM_TYPES[0];
}

/** Look up a structural constraint definition by id. */
export function getStructuralConstraint(
  id: StructuralConstraintId,
): StructuralConstraintDefinition {
  return (
    STRUCTURAL_CONSTRAINTS.find((entry) => entry.id === id) ?? STRUCTURAL_CONSTRAINTS[0]
  );
}

/** Look up a budget tier definition by id. */
export function getBudgetTier(id: BudgetTier): BudgetTierDefinition {
  return BUDGET_TIERS.find((entry) => entry.id === id) ?? BUDGET_TIERS[1];
}

/** Look up a natural light definition by id. */
export function getNaturalLight(
  id: "low" | "medium" | "high",
): NaturalLightDefinition {
  return NATURAL_LIGHT_LEVELS.find((entry) => entry.id === id) ?? NATURAL_LIGHT_LEVELS[1];
}
