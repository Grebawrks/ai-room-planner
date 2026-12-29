"use client";

import { DEMO_PROJECTS } from "@/data/demoProjects";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { listCloudProjects } from "@/lib/storage/cloudProjects";
import { mergeProjectsWithDemos } from "@/lib/storage/projectMerge";
import type { RoomProject } from "@/types/architecture";

/**
 * Cloud projects as an external store.
 *
 * Supabase data arrives asynchronously, so it cannot be read during render the
 * way `localStorage` can. Wrapping it in `useSyncExternalStore` keeps the
 * component API identical to the local store (`projectsStore.ts`) and — just as
 * importantly — keeps React state updates out of effect bodies, where they would
 * cause cascading renders.
 *
 * The module owns the cache; React only subscribes and re-reads a snapshot.
 */

export type CloudStatus = "idle" | "loading" | "ready" | "error";
export type ProjectsSource = "local" | "guest" | "cloud";

export interface CloudSnapshot {
  status: CloudStatus;
  signedInEmail: string | null;
  projects: RoomProject[];
  error: string | null;
}

const IDLE: CloudSnapshot = {
  status: "idle",
  signedInEmail: null,
  projects: [],
  error: null,
};

let snapshot: CloudSnapshot = IDLE;
const listeners = new Set<() => void>();

function emit(next: CloudSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function subscribeCloudProjects(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function getCloudSnapshot(): CloudSnapshot {
  return snapshot;
}

/** Server render has no session, so it always sees the idle snapshot. */
export function getCloudServerSnapshot(): CloudSnapshot {
  return IDLE;
}

/** True while a fetch is in flight, so the UI can show a spinner once. */
export function isCloudLoading(): boolean {
  return snapshot.status === "loading";
}

let inflight: Promise<void> | null = null;

/**
 * Fetch the signed-in user's projects.
 *
 * Concurrent callers share one request, which matters because the initial effect
 * and an auth-state change can fire at the same time.
 */
export function refreshCloudProjects(): Promise<void> {
  if (inflight) return inflight;

  inflight = (async () => {
    const supabase = getSupabaseBrowserClient();

    if (supabase === null) {
      emit({ ...IDLE });
      return;
    }

    emit({ ...snapshot, status: "loading", error: null });

    try {
      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        emit({ status: "ready", signedInEmail: null, projects: [], error: null });
        return;
      }

      const projects = await listCloudProjects();

      emit({
        status: "ready",
        signedInEmail: data.user.email ?? null,
        projects,
        error: null,
      });
    } catch (cause) {
      emit({
        status: "error",
        signedInEmail: snapshot.signedInEmail,
        projects: [],
        error:
          cause instanceof Error ? cause.message : "Cloud projects could not be loaded.",
      });
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/**
 * Mirror the projects the user sees.
 *
 * Demos are attached so they are always visible and always read-only. The merge
 * is idempotent: a demo id that is already present is skipped, so a caller that
 * receives an already merged list cannot end up rendering the same card twice.
 */
export function withDemos(projects: readonly RoomProject[]): RoomProject[] {
  return mergeProjectsWithDemos(projects, DEMO_PROJECTS);
}
