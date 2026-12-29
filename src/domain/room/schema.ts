import { z } from "zod";

import { ROOM_TYPES } from "./types";

/**
 * Input contracts for the room feature.
 *
 * The same schemas guard the server actions and the API route handlers, so an
 * invalid payload can never reach the database no matter which entry point is
 * used.
 */

/** Integer centimetre field with an inclusive range. */
function centimetres(min: number, max: number, label: string) {
  return z
    .number()
    .int(`${label} must be a whole number of centimetres.`)
    .min(min, `${label} must be at least ${min} cm.`)
    .max(max, `${label} must be at most ${max} cm.`);
}

export const roomTypeSchema = z.enum(ROOM_TYPES);

export const roomDimensionsSchema = z.object({
  widthCm: centimetres(150, 1200, "Width"),
  lengthCm: centimetres(150, 1500, "Length"),
  heightCm: centimetres(200, 400, "Height"),
});

export const roomInputSchema = roomDimensionsSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, "Room name is required.")
    .max(60, "Room name must be 60 characters or fewer."),
  roomType: roomTypeSchema,
});

export type RoomInput = z.infer<typeof roomInputSchema>;
export type RoomDimensionsInput = z.infer<typeof roomDimensionsSchema>;
