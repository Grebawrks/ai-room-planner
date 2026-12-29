"use client";

import { useSyncExternalStore } from "react";

import type { RoomProject } from "@/types/architecture";

import { dedupeProjectsById } from "./projectMerge";
import { getProjectsRepository, PROJECTS_CHANGED_EVENT } from "./projectsStorage";

/**
 * External store wrapper around the projects repository.
 *
 * `useSyncExternalStore` is the React-blessed way to read an external,
 * browser-owned store such as `localStorage`. It gives us three things a plain
 * `useEffect` + `useState` cannot:
 *
 *  - a stable server snapshot, so hydration never mismatches;
 *  - automatic re-render when another tab writes to storage;
 *  - no `setState` inside an effect, which React 19 flags as a cascading render.
 *
 * Snapshots are memoised by identity: `getSnapshot` must return the *same*
 * reference while the data is unchanged, otherwise React re-renders forever.
 */

/** Stable empty array for the server snapshot and the empty state. */
const EMPTY: RoomProject[] = [];

let cachedProjects: RoomProject[] = EMPTY;
let cachedSignature = "\u0000";

function signatureOf(projects: readonly RoomProject[]): string {
  return projects.map((project) => `${project.id}:${project.updatedAt}`).join("|");
}

/** Current projects, with a reference that only changes when the data changes. */
export function getProjectsSnapshot(): RoomProject[] {
  // Last line of defence before React sees the list: one entry per id means one
  // `key` per card, whatever the repository or a stale payload produced.
  const projects = dedupeProjectsById(getProjectsRepository().list());
  const signature = signatureOf(projects);

  if (signature !== cachedSignature) {
    cachedSignature = signature;
    cachedProjects = projects;
  }

  return cachedProjects;
}

/** Server render never has access to `localStorage`, so it renders the empty state. */
export function getProjectsServerSnapshot(): RoomProject[] {
  return EMPTY;
}

/** Subscribe to same-tab mutations and cross-tab storage events. */
export function subscribeToProjects(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(PROJECTS_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(PROJECTS_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** All projects (drafts and demos). Safe during SSR. */
export function useProjects(): RoomProject[] {
  return useSyncExternalStore(
    subscribeToProjects,
    getProjectsSnapshot,
    getProjectsServerSnapshot,
  );
}
