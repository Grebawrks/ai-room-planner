import "server-only";

import { createId } from "@/lib/utils";
import type { RoomType } from "@/domain/room/types";

import { getDb } from "./client";

/**
 * Persistence for rooms and their furniture selection.
 *
 * Only this module talks SQL; the rest of the app uses these typed functions.
 */

export interface RoomFurnitureRecord {
  id: string;
  catalogueItemId: string;
  quantity: number;
}

export interface RoomRecord {
  id: string;
  name: string;
  roomType: RoomType;
  widthCm: number;
  lengthCm: number;
  heightCm: number;
  createdAt: string;
  updatedAt: string;
  furniture: RoomFurnitureRecord[];
}

interface RoomRow {
  id: string;
  name: string;
  room_type: string;
  width_cm: number;
  length_cm: number;
  height_cm: number;
  created_at: string;
  updated_at: string;
}

interface FurnitureRow {
  id: string;
  room_id: string;
  catalogue_item_id: string;
  quantity: number;
}

export interface CreateRoomData {
  name: string;
  roomType: RoomType;
  widthCm: number;
  lengthCm: number;
  heightCm: number;
  furniture: Array<{ catalogueItemId: string; quantity: number }>;
}

function toRoom(row: RoomRow, furniture: RoomFurnitureRecord[]): RoomRecord {
  return {
    id: row.id,
    name: row.name,
    roomType: row.room_type as RoomType,
    widthCm: row.width_cm,
    lengthCm: row.length_cm,
    heightCm: row.height_cm,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    furniture,
  };
}

function furnitureForRooms(roomIds: string[]): Map<string, RoomFurnitureRecord[]> {
  const grouped = new Map<string, RoomFurnitureRecord[]>();
  if (roomIds.length === 0) return grouped;

  const db = getDb();
  const placeholders = roomIds.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT id, room_id, catalogue_item_id, quantity
         FROM room_furniture
        WHERE room_id IN (${placeholders})
        ORDER BY created_at ASC`,
    )
    .all(...roomIds) as unknown as FurnitureRow[];

  for (const row of rows) {
    const list = grouped.get(row.room_id) ?? [];
    list.push({
      id: row.id,
      catalogueItemId: row.catalogue_item_id,
      quantity: row.quantity,
    });
    grouped.set(row.room_id, list);
  }

  return grouped;
}

/** All rooms, newest first, with their furniture selection. */
export function listRooms(): RoomRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM rooms ORDER BY created_at DESC")
    .all() as unknown as RoomRow[];

  const furniture = furnitureForRooms(rows.map((row) => row.id));

  return rows.map((row) => toRoom(row, furniture.get(row.id) ?? []));
}

/** A single room, or `null` when the id does not exist. */
export function getRoomById(id: string): RoomRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM rooms WHERE id = ?").get(id) as
    RoomRow | undefined;

  if (!row) return null;

  const furniture = furnitureForRooms([row.id]);
  return toRoom(row, furniture.get(row.id) ?? []);
}

/** Insert a room and its furniture in a single transaction. */
export function createRoom(data: CreateRoomData): RoomRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const id = createId();

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO rooms (id, name, room_type, width_cm, length_cm, height_cm, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      data.name,
      data.roomType,
      data.widthCm,
      data.lengthCm,
      data.heightCm,
      now,
      now,
    );

    const insertItem = db.prepare(
      `INSERT INTO room_furniture (id, room_id, catalogue_item_id, quantity, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    );

    for (const item of data.furniture) {
      insertItem.run(createId(), id, item.catalogueItemId, item.quantity, now);
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const created = getRoomById(id);
  if (!created) {
    throw new Error("Room was inserted but could not be read back.");
  }
  return created;
}

/** Remove a room and (via ON DELETE CASCADE) its furniture rows. */
export function deleteRoom(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM rooms WHERE id = ?").run(id);
  return result.changes > 0;
}

/** Count of stored rooms, used by the dashboard summary. */
export function countRooms(): number {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) AS total FROM rooms").get() as unknown as {
    total: number;
  };
  return row.total;
}
