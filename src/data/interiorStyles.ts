import type { RoomTypeId, StyleId } from "@/types/architecture";

/**
 * Structured metadata for the seven interior styles.
 *
 * Every field is here to be consumed twice: once by the UI (to explain a style
 * before the user commits) and once by `src/lib/ai/promptBuilder.ts` (to describe
 * the look to an image model). Keeping both consumers on the same source means
 * the preview and the eventual render cannot drift apart.
 */

export interface StylePaletteEntry {
  name: string;
  /** Uppercase hex code, e.g. `#F2EEE7`. */
  hex: string;
}

export interface InteriorStyle {
  id: StyleId;
  label: string;
  /** One sentence a non-designer can act on. */
  summary: string;
  /** Longer explanation shown on the style card. */
  description: string;
  palette: readonly StylePaletteEntry[];
  signatureMaterials: readonly string[];
  lighting: string;
  /** Room types this style tends to suit best. */
  bestFor: readonly RoomTypeId[];
  /** Keywords appended verbatim to the generation prompt. */
  promptKeywords: readonly string[];
  /**
   * Local editorial photograph of a room in this style, from `public/styles/`.
   *
   * Same-origin on purpose: the style cards and the Studio thumbnail grid are
   * both image-heavy, and a broken remote link would leave a hole in a page
   * whose whole argument is visual.
   */
  previewSrc: string;
  /** Alt text describing the photograph, for screen readers and failed loads. */
  previewAlt: string;
}

export const INTERIOR_STYLES: readonly InteriorStyle[] = [
  {
    id: "modern",
    label: "Modern",
    summary: "Clean lines, neutral base, one bold accent.",
    description:
      "Contemporary shapes with smooth surfaces and a restrained palette. Furniture sits low, storage is handleless, and decoration is kept to a minimum.",
    palette: [
      { name: "Chalk", hex: "#F4F4F2" },
      { name: "Graphite", hex: "#3A3D42" },
      { name: "Cobalt", hex: "#2F6BFF" },
      { name: "Warm oak", hex: "#B98C5A" },
      { name: "Matte black", hex: "#1C1E22" },
    ],
    signatureMaterials: ["Lacquered MDF", "Brushed steel", "Tempered glass", "Veneer oak"],
    lighting: "Recessed spots plus a slim linear pendant over the main surface.",
    bestFor: ["living-room", "office", "kitchen"],
    promptKeywords: [
      "contemporary interior",
      "clean geometric lines",
      "matte surfaces",
      "handleless storage",
      "neutral palette with one accent",
      "architectural photography",
    ],
    previewSrc: "/styles/modern.jpg",
    previewAlt: "Modern living room with clean lines, neutral base and one bold accent",
  },
  {
    id: "minimalist",
    label: "Minimalist",
    summary: "Few objects, generous empty space, hidden storage.",
    description:
      "Everything that is not needed is removed. Surfaces are uninterrupted, storage disappears into the walls, and visual weight is deliberately low.",
    palette: [
      { name: "Paper", hex: "#FAFAF8" },
      { name: "Pale grey", hex: "#E4E4E1" },
      { name: "Soft black", hex: "#2A2A2A" },
      { name: "Pale ash", hex: "#D6C9B8" },
    ],
    signatureMaterials: ["Microcement", "White oak", "Linen", "Powder-coated steel"],
    lighting: "Indirect wall washing, one sculptural fixture, no visible cables.",
    bestFor: ["bedroom", "living-room", "office"],
    promptKeywords: [
      "minimalist interior",
      "uncluttered",
      "negative space",
      "hidden storage",
      "monochrome palette",
      "soft diffused light",
    ],
    previewSrc: "/styles/minimalist.jpg",
    previewAlt: "Minimalist room with uninterrupted surfaces and generous empty space",
  },
  {
    id: "scandinavian",
    label: "Scandinavian",
    summary: "Light wood, soft textiles, as much daylight as possible.",
    description:
      "Built for dark winters: pale walls bounce light, light timber warms the room, and wool or sheepskin adds texture without weight.",
    palette: [
      { name: "Snow", hex: "#F7F7F4" },
      { name: "Birch", hex: "#DFCFAF" },
      { name: "Muted sage", hex: "#A8B5A0" },
      { name: "Dusty blue", hex: "#8FA8BF" },
      { name: "Warm white", hex: "#EFEAE3" },
    ],
    signatureMaterials: ["Light oak", "Brushed ash", "Wool", "Sheepskin", "Matte ceramic"],
    lighting: "Layered warm pools of light from floor and table lamps, never overhead only.",
    bestFor: ["living-room", "bedroom", "office"],
    promptKeywords: [
      "scandinavian interior",
      "light oak furniture",
      "soft wool textiles",
      "bright airy space",
      "hygge",
      "natural daylight",
    ],
    previewSrc: "/styles/scandinavian.jpg",
    previewAlt: "Scandinavian interior with light oak, wool textiles and bright daylight",
  },
  {
    id: "industrial",
    label: "Industrial",
    summary: "Exposed structure, raw metal, reclaimed timber.",
    description:
      "Honest materials left visible: brickwork, concrete, ducting and steel. Furniture is sturdy and functional, with a patina that is allowed to show.",
    palette: [
      { name: "Concrete", hex: "#9A9A97" },
      { name: "Rust", hex: "#A65A3C" },
      { name: "Charcoal", hex: "#2B2B2B" },
      { name: "Reclaimed oak", hex: "#8B6B4A" },
      { name: "Galvanised", hex: "#B6BCC0" },
    ],
    signatureMaterials: ["Exposed brick", "Polished concrete", "Blackened steel", "Reclaimed timber"],
    lighting: "Pendant cage lights and track spotlights on exposed conduit.",
    bestFor: ["living-room", "office", "kitchen"],
    promptKeywords: [
      "industrial loft interior",
      "exposed brick",
      "raw concrete",
      "black steel framing",
      "reclaimed timber",
      "visible ducting and conduit",
    ],
    previewSrc: "/styles/industrial.jpg",
    previewAlt: "Industrial loft with exposed brick, raw concrete and black steel framing",
  },
  {
    id: "luxury",
    label: "Luxury",
    summary: "Rich materials, precise joinery, controlled lighting.",
    description:
      "Depth and tactility over decoration. Stone, velvet and brushed brass are used sparingly but at full quality, with joinery built to fit the room exactly.",
    palette: [
      { name: "Marble white", hex: "#F0EDE8" },
      { name: "Deep emerald", hex: "#1F4A3D" },
      { name: "Brushed brass", hex: "#C6A15B" },
      { name: "Espresso", hex: "#3B2C24" },
      { name: "Velvet plum", hex: "#5B3A52" },
    ],
    signatureMaterials: ["Honed marble", "Velvet", "Brushed brass", "Walnut", "Hand-knotted wool"],
    lighting: "Layered dimmable circuits, concealed cove lighting, statement chandelier.",
    bestFor: ["living-room", "bedroom", "bathroom"],
    promptKeywords: [
      "luxury interior",
      "honed marble",
      "brushed brass details",
      "bespoke joinery",
      "velvet upholstery",
      "layered warm lighting",
    ],
    previewSrc: "/styles/luxury.jpg",
    previewAlt: "Luxury interior with honed stone, velvet upholstery and brushed brass details",
  },
  {
    id: "classic",
    label: "Classic",
    summary: "Symmetry, mouldings, traditional proportions.",
    description:
      "A room composed around a centre line. Panelling and cornices frame the space, furniture is leggy and formal, and textiles carry the pattern.",
    palette: [
      { name: "Antique cream", hex: "#F1E9DA" },
      { name: "Sage green", hex: "#7E8F76" },
      { name: "Burgundy", hex: "#6E2639" },
      { name: "Gilded gold", hex: "#B99655" },
      { name: "Mahogany", hex: "#5A3526" },
    ],
    signatureMaterials: ["Painted panelling", "Solid mahogany", "Silk", "Wool damask", "Gilt frame"],
    lighting: "Symmetrical wall sconces, a central chandelier on a dimmer.",
    bestFor: ["living-room", "bedroom", "office"],
    promptKeywords: [
      "classic interior",
      "wall panelling and cornices",
      "symmetrical layout",
      "antique furniture",
      "patterned textiles",
      "warm traditional lighting",
    ],
    previewSrc: "/styles/classic.jpg",
    previewAlt: "Classic room with wall panelling, cornices and symmetrical furniture",
  },
  {
    id: "japandi",
    label: "Japandi",
    summary: "Japanese restraint meets Scandinavian warmth.",
    description:
      "Low, horizontal furniture, natural materials and deliberate emptiness. Craft is visible in the joints; decoration stays functional.",
    palette: [
      { name: "Rice paper", hex: "#F3EFE6" },
      { name: "Smoked oak", hex: "#8A6E4F" },
      { name: "Charred cedar", hex: "#2E2A26" },
      { name: "Moss", hex: "#7C8A6B" },
      { name: "Clay", hex: "#C4A79A" },
    ],
    signatureMaterials: ["Smoked oak", "Rattan", "Linen", "Stoneware", "Washi paper"],
    lighting: "Paper lanterns and low warm pools of light, nothing overhead and harsh.",
    bestFor: ["bedroom", "living-room", "office"],
    promptKeywords: [
      "japandi interior",
      "low horizontal furniture",
      "smoked oak and rattan",
      "wabi-sabi imperfection",
      "paper lantern lighting",
      "calm muted palette",
    ],
    previewSrc: "/styles/japandi.jpg",
    previewAlt: "Japandi room with low smoked-oak furniture, rattan and paper lighting",
  },
];

const STYLES_BY_ID = new Map(INTERIOR_STYLES.map((style) => [style.id, style]));

/** Look up one style by id, falling back to the first entry. */
export function getInteriorStyle(id: StyleId): InteriorStyle {
  return STYLES_BY_ID.get(id) ?? INTERIOR_STYLES[0];
}
