"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCatalogueEntry } from "@/data/furniture-catalogue";
import { roomInputSchema } from "@/domain/room/schema";
import { createRoom, deleteRoom } from "@/lib/db/rooms";
import type { RoomFormState } from "@/lib/room-form-state";

/** Upper bound for a single catalogue line, keeps the planner responsive. */
const MAX_QUANTITY = 4;

/** Convert a Zod error into a plain field -> messages map for the form. */
function toFieldErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    (fieldErrors[key] ??= []).push(issue.message);
  }

  return fieldErrors;
}

/**
 * Validate the submitted room form, persist it and continue to its detail page.
 * Returns `RoomFormState` when validation fails; otherwise it never returns
 * because `redirect` throws.
 */
export async function createRoomAction(
  _previousState: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const parsed = roomInputSchema.safeParse({
    name: formData.get("name"),
    roomType: formData.get("roomType"),
    widthCm: Number(formData.get("widthCm")),
    lengthCm: Number(formData.get("lengthCm")),
    heightCm: Number(formData.get("heightCm")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const furniture: Array<{ catalogueItemId: string; quantity: number }> = [];

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("quantity:")) continue;

    const catalogueItemId = key.slice("quantity:".length);
    if (!getCatalogueEntry(catalogueItemId)) continue;

    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1) continue;

    furniture.push({
      catalogueItemId,
      quantity: Math.min(quantity, MAX_QUANTITY),
    });
  }

  const room = createRoom({ ...parsed.data, furniture });

  revalidatePath("/rooms");
  redirect(`/rooms/${room.id}`);
}

/** Delete a room and send the user back to the list. */
export async function deleteRoomAction(formData: FormData): Promise<void> {
  const id = formData.get("roomId");

  if (typeof id === "string" && id.length > 0) {
    deleteRoom(id);
  }

  revalidatePath("/rooms");
  redirect("/rooms");
}
