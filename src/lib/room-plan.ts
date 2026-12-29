import { getCatalogueEntry, type CatalogueEntry } from "@/data/furniture-catalogue";
import { planLayout } from "@/domain/layout/engine";
import { withValidation } from "@/domain/layout/validator";
import type { LayoutPlan } from "@/domain/layout/types";
import type { FurnitureItem } from "@/domain/furniture/types";
import type { RoomRecord } from "@/lib/db/rooms";

/**
 * Turn a stored room (dimensions + a catalogue selection with quantities) into a
 * validated layout plan.
 *
 * Kept as a pure function, separate from the database module, so it can be unit
 * tested without a running server or SQLite file.
 */
export function buildRoomPlan(room: RoomRecord): LayoutPlan {
  const items: FurnitureItem[] = [];

  for (const selection of room.furniture) {
    const entry: CatalogueEntry | undefined = getCatalogueEntry(
      selection.catalogueItemId,
    );
    if (!entry) continue;

    const quantity = Math.max(1, Math.min(selection.quantity, 4));

    for (let index = 0; index < quantity; index += 1) {
      items.push({
        id: `${entry.id}#${index + 1}`,
        name: entry.name,
        category: entry.category,
        widthCm: entry.widthCm,
        depthCm: entry.depthCm,
        heightCm: entry.heightCm,
      });
    }
  }

  const plan = planLayout(
    { widthCm: room.widthCm, lengthCm: room.lengthCm, heightCm: room.heightCm },
    items,
  );

  return withValidation(plan);
}
