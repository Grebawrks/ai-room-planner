import type { NaturalLightLevel, RoomTypeId, StyleId } from "@/types/architecture";

/**
 * Built-in sample rooms, as real architectural photography.
 *
 * Phase 5B replaced the previous inline-SVG drawings with photographs. The
 * reason is editorial, not cosmetic: a stylised cartoon room cannot demonstrate
 * that the render respects a real room's walls, openings and camera angle, and
 * it makes the before/after comparison meaningless — both sides were drawings.
 *
 * The photos live in `public/samples/`, so they are same-origin. That matters
 * twice: the before/after slider needs no CORS handling, and
 * `toApiImagePayload()` can rasterise one onto a canvas and send it to
 * `/api/generate` without tainting the canvas.
 *
 * The "after" photo is a curated reference interior rather than an actual
 * render, so the Studio labels it as a preview and never presents it as output.
 */

export interface SampleRoom {
  id: string;
  label: string;
  description: string;
  roomType: RoomTypeId;
  styleId: StyleId;
  widthM: number;
  lengthM: number;
  ceilingHeightM: number;
  doors: number;
  windows: number;
  naturalLight: NaturalLightLevel;
  /** Local photo of the room as it stands today. */
  beforeSrc: string;
  /** Local reference photo of the same room type after a redesign. */
  afterSrc: string;
  /** Alt text for the "before" photo, describing what is actually visible. */
  beforeAlt: string;
  /** Alt text for the "after" photo. */
  afterAlt: string;
}

export const SAMPLE_ROOMS: readonly SampleRoom[] = [
  {
    id: "sample-living",
    label: "Sunlit living room",
    description: "4.2 × 5.4 m · two windows · oak floor",
    roomType: "living-room",
    styleId: "scandinavian",
    widthM: 4.2,
    lengthM: 5.4,
    ceilingHeightM: 2.7,
    doors: 1,
    windows: 2,
    naturalLight: "high",
    beforeSrc: "/samples/sample-living-before.jpg",
    afterSrc: "/samples/sample-living-after.jpg",
    beforeAlt: "Lived-in living room with a sofa, coffee table and tall windows",
    afterAlt: "Scandinavian living room with pale oak, wool textiles and soft daylight",
  },
  {
    id: "sample-bedroom",
    label: "Compact bedroom",
    description: "3.1 × 3.6 m · one window · low ceiling",
    roomType: "bedroom",
    styleId: "japandi",
    widthM: 3.1,
    lengthM: 3.6,
    ceilingHeightM: 2.4,
    doors: 1,
    windows: 1,
    naturalLight: "low",
    beforeSrc: "/samples/sample-bedroom-before.jpg",
    afterSrc: "/samples/sample-bedroom-after.jpg",
    beforeAlt: "Bedroom with a made bed, side tables and a single window",
    afterAlt: "Japandi bedroom with low oak furniture and warm paper lighting",
  },
  {
    id: "sample-office",
    label: "Loft home office",
    description: "3.4 × 4.1 m · exposed structure",
    roomType: "office",
    styleId: "industrial",
    widthM: 3.4,
    lengthM: 4.1,
    ceilingHeightM: 3.2,
    doors: 1,
    windows: 2,
    naturalLight: "medium",
    beforeSrc: "/samples/sample-office-before.jpg",
    afterSrc: "/samples/sample-office-after.jpg",
    beforeAlt: "Home office with a desk, shelving and exposed structural elements",
    afterAlt: "Industrial loft office with steel framing and concrete surfaces",
  },
];

/** Look up a sample room by id. */
export function getSampleRoom(id: string): SampleRoom | undefined {
  return SAMPLE_ROOMS.find((room) => room.id === id);
}

/**
 * Hero pair for the homepage.
 *
 * Taken from the living room so the marketing page and the Studio show the same
 * room: a visitor who opens the Studio right after the hero recognises it.
 */
export const HERO_BEFORE = "/samples/hero-before.jpg";
export const HERO_AFTER = "/samples/hero-after.jpg";

export const HERO_BEFORE_ALT =
  "Lived-in apartment living room with books, plants and mixed furniture";
export const HERO_AFTER_ALT =
  "The same room redesign: warm minimal interior with oak, linen and bronze details";
