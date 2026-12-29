import type { NaturalLightLevel, RoomTypeId, StyleId } from "@/types/architecture";

/**
 * Built-in sample rooms.
 *
 * The artwork is generated as inline SVG data URLs rather than shipped as image
 * files: nothing can 404, nothing loads over the network, and the "before" and
 * "after" variants of a room come from the same geometry so the slider lines up
 * perfectly. Each room is a simple one-point perspective drawing.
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
  /** Empty room, as it would look before a redesign. */
  beforeDataUrl: string;
  /** Styled version of the same room. */
  afterDataUrl: string;
}

interface ArtSpec {
  /** Accent colour for the "after" variant. */
  accent: string;
  /** Wall colour in the "after" variant. */
  wall: string;
  /** Floor colour. */
  floor: string;
  /** Biased furniture silhouettes for the styled variant. */
  furniture: "living" | "bedroom" | "office";
}

const W = 1200;
const H = 800;

function encodeSvg(svg: string): string {
  // `encodeURIComponent` keeps the SVG readable and avoids btoa's unicode issues.
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;
}

/** Furniture silhouettes per room family, drawn in the back-wall plane. */
function furnitureMarkup(kind: ArtSpec["furniture"], accent: string, styled: boolean): string {
  const body = styled ? accent : "#2a2d34";
  const soft = styled ? `${accent}55` : "#23262c";

  if (kind === "bedroom") {
    return `
      <rect x="430" y="470" width="340" height="130" rx="10" fill="${body}" opacity="${styled ? 0.85 : 0.5}"/>
      <rect x="430" y="440" width="340" height="46" rx="10" fill="${soft}"/>
      <rect x="404" y="470" width="34" height="130" rx="8" fill="${body}" opacity="0.7"/>
      <rect x="762" y="470" width="34" height="130" rx="8" fill="${body}" opacity="0.7"/>
      <rect x="830" y="500" width="90" height="100" rx="8" fill="${soft}"/>
    `;
  }

  if (kind === "office") {
    return `
      <rect x="470" y="470" width="260" height="22" rx="6" fill="${body}" opacity="${styled ? 0.9 : 0.5}"/>
      <rect x="486" y="492" width="16" height="108" rx="4" fill="${soft}"/>
      <rect x="698" y="492" width="16" height="108" rx="4" fill="${soft}"/>
      <rect x="540" y="404" width="120" height="66" rx="8" fill="${soft}"/>
      <rect x="820" y="380" width="150" height="220" rx="8" fill="${soft}" opacity="0.7"/>
    `;
  }

  return `
    <rect x="380" y="486" width="360" height="114" rx="12" fill="${body}" opacity="${styled ? 0.9 : 0.5}"/>
    <rect x="380" y="446" width="360" height="52" rx="12" fill="${soft}"/>
    <rect x="352" y="486" width="34" height="114" rx="8" fill="${body}" opacity="0.7"/>
    <rect x="734" y="486" width="34" height="114" rx="8" fill="${body}" opacity="0.7"/>
    <rect x="500" y="600" width="140" height="14" rx="6" fill="${soft}"/>
  `;
}

/**
 * Draw one room.
 *
 * `styled` switches the palette and adds furniture, which is what makes the two
 * variants differ while sharing identical geometry.
 */
function buildRoomSvg(spec: ArtSpec, styled: boolean): string {
  const wall = styled ? spec.wall : "#3a3d44";
  const floor = styled ? spec.floor : "#2f3238";
  const accent = spec.accent;

  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <defs>
        <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${wall}" stop-opacity="1"/>
          <stop offset="100%" stop-color="${wall}" stop-opacity="0.82"/>
        </linearGradient>
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${floor}" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="${floor}" stop-opacity="0.6"/>
        </linearGradient>
        <linearGradient id="windowLight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e8eefc" stop-opacity="${styled ? "0.92" : "0.55"}"/>
          <stop offset="100%" stop-color="#b9c8e0" stop-opacity="${styled ? "0.62" : "0.3"}"/>
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="22%" r="58%">
          <stop offset="0%" stop-color="${styled ? accent : "#ffffff"}" stop-opacity="${styled ? "0.22" : "0.06"}"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <!-- Back wall -->
      <rect x="0" y="0" width="${W}" height="${H * 0.66}" fill="url(#wallGrad)"/>

      <!-- Floor -->
      <polygon points="0,${H * 0.66} ${W},${H * 0.66} ${W},${H} 0,${H}" fill="url(#floorGrad)"/>

      <!-- Floor board lines in perspective -->
      <g stroke="${styled ? accent : "#ffffff"}" stroke-opacity="0.07" stroke-width="2">
        <line x1="0" y1="${H * 0.7}" x2="${W}" y2="${H * 0.7}"/>
        <line x1="0" y1="${H * 0.76}" x2="${W}" y2="${H * 0.76}"/>
        <line x1="0" y1="${H * 0.84}" x2="${W}" y2="${H * 0.84}"/>
        <line x1="0" y1="${H * 0.94}" x2="${W}" y2="${H * 0.94}"/>
        <line x1="240" y1="${H * 0.66}" x2="-80" y2="${H}"/>
        <line x1="560" y1="${H * 0.66}" x2="440" y2="${H}"/>
        <line x1="880" y1="${H * 0.66}" x2="1120" y2="${H}"/>
      </g>

      <!-- Window -->
      <rect x="150" y="150" width="300" height="300" rx="6" fill="url(#windowLight)"/>
      <rect x="150" y="150" width="300" height="300" rx="6" fill="none" stroke="${styled ? accent : "#5a5f68"}" stroke-opacity="0.5" stroke-width="6"/>
      <line x1="300" y1="150" x2="300" y2="450" stroke="${styled ? accent : "#5a5f68"}" stroke-opacity="0.4" stroke-width="5"/>
      <line x1="150" y1="300" x2="450" y2="300" stroke="${styled ? accent : "#5a5f68"}" stroke-opacity="0.4" stroke-width="5"/>

      <!-- Light pool cast on the floor -->
      <polygon points="150,452 450,452 600,${H} 40,${H}" fill="${styled ? accent : "#ffffff"}" opacity="${styled ? "0.1" : "0.03"}"/>

      <!-- Door on the right -->
      <rect x="900" y="230" width="200" height="298" rx="4" fill="#000000" opacity="0.25"/>
      <rect x="900" y="230" width="200" height="298" rx="4" fill="none" stroke="${styled ? accent : "#5a5f68"}" stroke-opacity="0.35" stroke-width="6"/>
      <circle cx="1070" cy="380" r="8" fill="${styled ? accent : "#5a5f68"}" opacity="0.65"/>

      <!-- Skirting -->
      <rect x="0" y="${H * 0.66 - 14}" width="${W}" height="14" fill="${styled ? accent : "#ffffff"}" opacity="0.08"/>

      ${furnitureMarkup(spec.furniture, accent, styled)}

      <!-- Ambient glow -->
      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#glow)"/>

      <!-- Vignette -->
      <rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#000000" stroke-opacity="0.35" stroke-width="120"/>
    </svg>
  `);
}

/** Build one sample room with matched before/after artwork. */
function sampleRoom(
  base: Omit<SampleRoom, "beforeDataUrl" | "afterDataUrl">,
  spec: ArtSpec,
): SampleRoom {
  return {
    ...base,
    beforeDataUrl: buildRoomSvg(spec, false),
    afterDataUrl: buildRoomSvg(spec, true),
  };
}

export const SAMPLE_ROOMS: readonly SampleRoom[] = [
  sampleRoom(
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
    },
    {
      accent: "#c8a96a",
      wall: "#efe9df",
      floor: "#c2a882",
      furniture: "living",
    },
  ),
  sampleRoom(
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
    },
    {
      accent: "#8a6e4f",
      wall: "#e8e2d6",
      floor: "#a98d6b",
      furniture: "bedroom",
    },
  ),
  sampleRoom(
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
    },
    {
      accent: "#a65a3c",
      wall: "#8e8a84",
      floor: "#6f6a63",
      furniture: "office",
    },
  ),
];

/** Look up a sample room by id. */
export function getSampleRoom(id: string): SampleRoom | undefined {
  return SAMPLE_ROOMS.find((room) => room.id === id);
}

/**
 * A neutral "before" and "after" pair for the homepage hero, taken from the
 * living room so the marketing page and the Studio show the same room.
 */
export const HERO_BEFORE = SAMPLE_ROOMS[0].beforeDataUrl;
export const HERO_AFTER = SAMPLE_ROOMS[0].afterDataUrl;
