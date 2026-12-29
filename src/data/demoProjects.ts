import type {
  ProjectKind,
  RoomProject,
  RoomProjectContent,
} from "@/types/architecture";

/**
 * Demo projects shipped with the app.
 *
 * These are `kind: "demo"` and read-only. They exist so the dashboard has
 * something to show before the user saves anything, and so the filters and
 * search can be tried out immediately.
 *
 * They are generated from ordinary project content, which means they exercise
 * exactly the same rendering path as a real draft.
 */

function demoProject(
  id: string,
  createdAt: string,
  content: RoomProjectContent,
): RoomProject {
  return {
    ...content,
    id,
    kind: "demo" satisfies ProjectKind,
    createdAt,
    updatedAt: createdAt,
  };
}

export const DEMO_PROJECTS: readonly RoomProject[] = [
  demoProject("demo-scandi-living", "2026-11-02T09:15:00.000Z", {
    name: "Sunlit Scandinavian living room",
    roomType: "living-room",
    dimensions: { widthM: 4.2, lengthM: 5.4, ceilingHeightM: 2.7 },
    openings: { doors: 1, windows: 3 },
    naturalLight: "high",
    existingFurniture: "Oak sideboard, two sheepskin throws",
    constraints: ["radiator"],
    style: {
      styleId: "scandinavian",
      colorPreferences: "Off-white walls, pale sage accents",
      preferredFurniture: "Three-seat sofa, round oak coffee table, floor lamp, bookshelf",
      budgetTier: "mid-range",
      additionalInstructions:
        "Keep a clear path from the door to the balcony. Two people and a cat live here.",
    },
    photo: null,
  }),

  demoProject("demo-industrial-office", "2026-11-18T14:40:00.000Z", {
    name: "Loft home office",
    roomType: "office",
    dimensions: { widthM: 3.4, lengthM: 4.1, ceilingHeightM: 3.2 },
    openings: { doors: 1, windows: 2 },
    naturalLight: "medium",
    existingFurniture: "Blackened steel desk, reclaimed timber shelving",
    constraints: ["column", "load-bearing-wall"],
    style: {
      styleId: "industrial",
      colorPreferences: "Charcoal, rust, warm concrete grey",
      preferredFurniture: "Ergonomic chair, desk, tall shelving, task lamp",
      budgetTier: "economy",
      additionalInstructions:
        "Video calls happen daily, so the background behind the desk matters.",
    },
    photo: null,
  }),

  demoProject("demo-japandi-bedroom", "2026-12-05T07:05:00.000Z", {
    name: "Compact Japandi bedroom",
    roomType: "bedroom",
    dimensions: { widthM: 3.1, lengthM: 3.6, ceilingHeightM: 2.4 },
    openings: { doors: 1, windows: 1 },
    naturalLight: "low",
    existingFurniture: "Low platform bed",
    constraints: ["low-ceiling"],
    style: {
      styleId: "japandi",
      colorPreferences: "Rice paper white, smoked oak, muted moss",
      preferredFurniture: "Bed, small nightstand, paper lantern, linen curtains",
      budgetTier: "premium",
      additionalInstructions: "Storage has to be built in, there is no floor space for a wardrobe.",
    },
    photo: null,
  }),
];

/** Look up a demo project by id. */
export function getDemoProject(id: string): RoomProject | undefined {
  return DEMO_PROJECTS.find((project) => project.id === id);
}
