/**
 * Idempotent merging of stored projects.
 *
 * Demo projects are code, not data: every read path re-attaches them so they can
 * never be edited, deleted or charged against the storage quota. That is only
 * safe if attaching them twice cannot produce two entries with the same id.
 * Otherwise React receives the same `key` for a card in
 * `projects-dashboard.tsx` and warns that the list will behave unpredictably.
 *
 * Four realistic sources of a duplicate id existed before this module:
 *  - the repository already merged demos, and `useProjectsData` merged them again;
 *  - React Strict Mode mounts a client component twice, running the read twice;
 *  - a `localStorage` payload written before de-duplication existed;
 *  - two tabs writing at the same moment.
 *
 * These helpers are the single place that guarantees "at most one entry per
 * project id". They are pure and never touch storage, so they are cheap enough to
 * call on every read and trivial to unit test.
 */

/** Anything that carries a stable project id. */
export interface ProjectIdentity {
  id: string;
}

/**
 * Keep only the first occurrence of every id, preserving the original order.
 *
 * First-wins is deliberate: callers pass the most authoritative group first (the
 * user's own drafts), so a stale copy further down the list can never override or
 * duplicate the current record. Entries without a usable id are dropped rather
 * than handed to the renderer, because a card that cannot be keyed cannot be
 * reconciled by React.
 */
export function dedupeProjectsById<T extends ProjectIdentity>(
  projects: readonly (T | null | undefined)[],
): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];

  for (const project of projects) {
    if (!project || typeof project.id !== "string") continue;
    if (project.id.length === 0) continue;
    if (seen.has(project.id)) continue;

    seen.add(project.id);
    unique.push(project);
  }

  return unique;
}

/**
 * Attach the built-in demo projects to a user's list, idempotently.
 *
 * A demo whose id is already present is skipped instead of appended, so calling
 * this on an already merged list changes nothing. That is what makes seeding safe
 * to run on every read, on every re-mount, and on top of a stale stored payload.
 */
export function mergeProjectsWithDemos<T extends ProjectIdentity>(
  projects: readonly (T | null | undefined)[],
  demos: readonly (T | null | undefined)[],
): T[] {
  return dedupeProjectsById([...projects, ...demos]);
}
