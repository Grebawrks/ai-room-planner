import { NextResponse } from "next/server";
import { z } from "zod";

import { getCatalogueEntry } from "@/data/furniture-catalogue";
import { roomInputSchema } from "@/domain/room/schema";
import { createRoom, listRooms } from "@/lib/db/rooms";

/**
 * JSON API for rooms.
 *
 * The form uses Server Actions, but the same use cases are exposed here so the
 * data can be consumed by scripts, tests or a future client. Both entry points
 * share one validation contract.
 */

const createRoomRequestSchema = roomInputSchema.extend({
  furniture: z
    .array(
      z.object({
        catalogueItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(4),
      }),
    )
    .max(50)
    .default([]),
});

export async function GET() {
  return NextResponse.json({ rooms: listRooms() });
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = createRoomRequestSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 422 },
    );
  }

  const unknown = parsed.data.furniture.filter(
    (entry) => !getCatalogueEntry(entry.catalogueItemId),
  );

  if (unknown.length > 0) {
    return NextResponse.json(
      {
        error: "Unknown catalogue items.",
        items: unknown.map((entry) => entry.catalogueItemId),
      },
      { status: 422 },
    );
  }

  const room = createRoom(parsed.data);

  return NextResponse.json({ room }, { status: 201 });
}
