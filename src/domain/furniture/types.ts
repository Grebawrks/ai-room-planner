/**
 * Furniture domain types.
 *
 * A furniture item describes the *physical object* only. Where it ends up in a
 * room is decided by the layout engine and stored as a separate placement, so
 * the same object can be re-planned without losing its definition.
 */

export const FURNITURE_CATEGORIES = [
  "seating",
  "table",
  "storage",
  "bed",
  "appliance",
  "decor",
  "lighting",
] as const;

export type FurnitureCategory = (typeof FURNITURE_CATEGORIES)[number];

export interface FurnitureItem {
  id: string;
  name: string;
  category: FurnitureCategory;
  /** Size along the item's own local X axis, in centimetres. */
  widthCm: number;
  /** Size along the item's own local Y axis, in centimetres. */
  depthCm: number;
  heightCm: number;
}

/** Floor footprint of an item, independent of its position. */
export function footprintAreaCm2(
  item: Pick<FurnitureItem, "widthCm" | "depthCm">,
): number {
  return item.widthCm * item.depthCm;
}

/** Display label for a furniture category key. */
export function furnitureCategoryLabel(category: FurnitureCategory): string {
  switch (category) {
    case "seating":
      return "Seating";
    case "table":
      return "Table";
    case "storage":
      return "Storage";
    case "bed":
      return "Bed";
    case "appliance":
      return "Appliance";
    case "decor":
      return "Decor";
    case "lighting":
      return "Lighting";
    default:
      return "Item";
  }
}
