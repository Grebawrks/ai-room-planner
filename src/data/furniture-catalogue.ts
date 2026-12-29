import type { FurnitureCategory, FurnitureItem } from "@/domain/furniture/types";

/**
 * Built-in furniture catalogue.
 *
 * Dimensions are realistic minimum clearances for residential furniture, in
 * centimetres, and follow the convention width x depth as seen from the front.
 * This is plain data: it ships with the app and needs no seeding step.
 */

export interface CatalogueEntry extends FurnitureItem {
  /** Short note shown in the picker. */
  note: string;
  /** Preselected for the given room types. */
  recommendedFor: readonly string[];
}

export const FURNITURE_CATALOGUE: readonly CatalogueEntry[] = [
  // --- Beds ---------------------------------------------------------------
  {
    id: "bed-single",
    name: "Single bed",
    category: "bed",
    widthCm: 100,
    depthCm: 200,
    heightCm: 45,
    note: "90-100 cm wide sleeping place",
    recommendedFor: ["bedroom"],
  },
  {
    id: "bed-double",
    name: "Double bed",
    category: "bed",
    widthCm: 160,
    depthCm: 200,
    heightCm: 45,
    note: "Two adults, 160 x 200 cm mattress",
    recommendedFor: ["bedroom"],
  },
  {
    id: "bed-king",
    name: "King bed",
    category: "bed",
    widthCm: 180,
    depthCm: 200,
    heightCm: 50,
    note: "Extra width, needs a larger room",
    recommendedFor: [],
  },

  // --- Seating ------------------------------------------------------------
  {
    id: "sofa-3",
    name: "Three-seat sofa",
    category: "seating",
    widthCm: 210,
    depthCm: 90,
    heightCm: 85,
    note: "Main seating piece",
    recommendedFor: ["living-room"],
  },
  {
    id: "sofa-2",
    name: "Two-seat sofa",
    category: "seating",
    widthCm: 160,
    depthCm: 90,
    heightCm: 85,
    note: "Compact alternative to a three-seater",
    recommendedFor: [],
  },
  {
    id: "armchair",
    name: "Armchair",
    category: "seating",
    widthCm: 85,
    depthCm: 85,
    heightCm: 90,
    note: "Single comfortable seat",
    recommendedFor: ["living-room", "bedroom"],
  },
  {
    id: "dining-chair",
    name: "Dining chair",
    category: "seating",
    widthCm: 45,
    depthCm: 50,
    heightCm: 95,
    note: "Pairs with the dining table",
    recommendedFor: ["dining-room", "kitchen"],
  },
  {
    id: "office-chair",
    name: "Office chair",
    category: "seating",
    widthCm: 65,
    depthCm: 65,
    heightCm: 110,
    note: "Needs 60 cm behind it to roll back",
    recommendedFor: ["office"],
  },

  // --- Tables -------------------------------------------------------------
  {
    id: "coffee-table",
    name: "Coffee table",
    category: "table",
    widthCm: 110,
    depthCm: 60,
    heightCm: 40,
    note: "Centres the seating group",
    recommendedFor: ["living-room"],
  },
  {
    id: "dining-table",
    name: "Dining table",
    category: "table",
    widthCm: 120,
    depthCm: 80,
    heightCm: 75,
    note: "Seats four comfortably",
    recommendedFor: ["dining-room", "kitchen"],
  },
  {
    id: "desk",
    name: "Desk",
    category: "table",
    widthCm: 140,
    depthCm: 70,
    heightCm: 75,
    note: "Best placed along a wall or under a window",
    recommendedFor: ["office"],
  },
  {
    id: "side-table",
    name: "Side table",
    category: "table",
    widthCm: 45,
    depthCm: 45,
    heightCm: 55,
    note: "Small surface next to a seat",
    recommendedFor: [],
  },

  // --- Storage ------------------------------------------------------------
  {
    id: "wardrobe",
    name: "Wardrobe",
    category: "storage",
    widthCm: 180,
    depthCm: 60,
    heightCm: 220,
    note: "Needs 70 cm in front for the doors",
    recommendedFor: ["bedroom"],
  },
  {
    id: "bookshelf",
    name: "Bookshelf",
    category: "storage",
    widthCm: 90,
    depthCm: 35,
    heightCm: 200,
    note: "Slim wall-mounted unit",
    recommendedFor: ["office", "living-room"],
  },
  {
    id: "sideboard",
    name: "Sideboard",
    category: "storage",
    widthCm: 150,
    depthCm: 45,
    heightCm: 85,
    note: "Low storage that doubles as a surface",
    recommendedFor: ["living-room", "dining-room"],
  },
  {
    id: "nightstand",
    name: "Nightstand",
    category: "storage",
    widthCm: 45,
    depthCm: 40,
    heightCm: 55,
    note: "Sits beside the bed",
    recommendedFor: ["bedroom"],
  },

  // --- Appliances ---------------------------------------------------------
  {
    id: "fridge",
    name: "Refrigerator",
    category: "appliance",
    widthCm: 70,
    depthCm: 70,
    heightCm: 185,
    note: "Leave the door swing clear",
    recommendedFor: ["kitchen"],
  },
  {
    id: "stove",
    name: "Cooker",
    category: "appliance",
    widthCm: 60,
    depthCm: 60,
    heightCm: 90,
    note: "Part of the kitchen work triangle",
    recommendedFor: ["kitchen"],
  },
  {
    id: "washer",
    name: "Washing machine",
    category: "appliance",
    widthCm: 60,
    depthCm: 60,
    heightCm: 85,
    note: "Front loader needs free floor space",
    recommendedFor: ["bathroom"],
  },

  // --- Lighting & decor ---------------------------------------------------
  {
    id: "floor-lamp",
    name: "Floor lamp",
    category: "lighting",
    widthCm: 35,
    depthCm: 35,
    heightCm: 170,
    note: "Light for a reading corner",
    recommendedFor: ["living-room", "bedroom"],
  },
  {
    id: "plant",
    name: "Large plant",
    category: "decor",
    widthCm: 40,
    depthCm: 40,
    heightCm: 150,
    note: "Softens empty corners",
    recommendedFor: [],
  },
];

const CATALOGUE_BY_ID = new Map(FURNITURE_CATALOGUE.map((entry) => [entry.id, entry]));

/** Look up one catalogue entry by its stable id. */
export function getCatalogueEntry(id: string): CatalogueEntry | undefined {
  return CATALOGUE_BY_ID.get(id);
}

/** Entries that make sense as a default starting set for a room type. */
export function getRecommendedEntries(roomType: string): CatalogueEntry[] {
  return FURNITURE_CATALOGUE.filter((entry) => entry.recommendedFor.includes(roomType));
}

/** Group the catalogue by category for the picker UI. */
export function catalogueByCategory(): Map<FurnitureCategory, CatalogueEntry[]> {
  const grouped = new Map<FurnitureCategory, CatalogueEntry[]>();

  for (const entry of FURNITURE_CATALOGUE) {
    const bucket = grouped.get(entry.category);
    if (bucket) {
      bucket.push(entry);
    } else {
      grouped.set(entry.category, [entry]);
    }
  }

  return grouped;
}
