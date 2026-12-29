import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * SQLite access layer built on Node's built-in `node:sqlite` module.
 *
 * There is no native dependency to compile, which keeps a fresh clone working
 * with nothing more than `npm install`. The database file lives in `data/` and
 * is git-ignored.
 */

const DEFAULT_DB_PATH = path.join(process.cwd(), "data", "app.db");

/** Path of the SQLite file currently in use (overridable for tests). */
export function databasePath(): string {
  return process.env.DATABASE_PATH ?? DEFAULT_DB_PATH;
}

const MIGRATIONS = `
CREATE TABLE IF NOT EXISTS rooms (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  room_type   TEXT NOT NULL,
  width_cm    INTEGER NOT NULL,
  length_cm   INTEGER NOT NULL,
  height_cm   INTEGER NOT NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS room_furniture (
  id                 TEXT PRIMARY KEY,
  room_id            TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  catalogue_item_id  TEXT NOT NULL,
  quantity           INTEGER NOT NULL DEFAULT 1,
  created_at         TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_room_furniture_room_id
  ON room_furniture(room_id);
`;

interface DbCache {
  db: DatabaseSync | null;
  path: string | null;
}

/**
 * Reading from a synchronous database must not be cached across requests, so
 * the connection is memoised on `globalThis` (surviving dev hot reloads) instead
 * of in a module variable.
 */
const globalForDb = globalThis as typeof globalThis & {
  __roomPlannerDb?: DbCache;
};

function createConnection(file: string): DatabaseSync {
  if (file !== ":memory:") {
    mkdirSync(path.dirname(file), { recursive: true });
  }

  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(MIGRATIONS);
  return db;
}

/** Return the process-wide database connection, opening and migrating it once. */
export function getDb(): DatabaseSync {
  const file = databasePath();
  const cache = (globalForDb.__roomPlannerDb ??= { db: null, path: null });

  if (cache.db === null || cache.path !== file) {
    cache.db?.close();
    cache.db = createConnection(file);
    cache.path = file;
  }

  return cache.db;
}

/** Close the cached connection (used by tests and graceful shutdown). */
export function closeDb(): void {
  const cache = globalForDb.__roomPlannerDb;
  if (cache?.db) {
    cache.db.close();
    cache.db = null;
    cache.path = null;
  }
}
