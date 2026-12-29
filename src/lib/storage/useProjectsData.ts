"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { DEMO_PROJECTS } from "@/data/demoProjects";
import { useIsClient } from "@/lib/hooks/useIsClient";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  getCloudServerSnapshot,
  getCloudSnapshot,
  refreshCloudProjects,
  subscribeCloudProjects,
  type CloudSnapshot,
  type ProjectsSource,
} from "@/lib/storage/cloudProjectsStore";
import {
  deleteCloudProject,
  saveCloudProject,
} from "@/lib/storage/cloudProjects";
import { getProjectsRepository } from "@/lib/storage/projectsStorage";
import { mergeProjectsWithDemos } from "@/lib/storage/projectMerge";
import { useProjects } from "@/lib/storage/projectsStore";
import type { RoomProject, RoomProjectContent } from "@/types/architecture";

/**
 * Single entry point the UI uses to read and write projects.
 *
 * It decides between three situations and hides them behind one shape:
 *  - `local` — Supabase not configured: `localStorage` plus demos.
 *  - `guest` — Supabase configured, nobody signed in: same as local.
 *  - `cloud` — signed in: the user's Supabase rows plus demos.
 *
 * Both data sources are external stores read with `useSyncExternalStore`, so no
 * React state is written inside an effect.
 */

export interface ProjectsData {
  projects: RoomProject[];
  source: ProjectsSource;
  isLoading: boolean;
  error: string | null;
  signedInEmail: string | null;
  refresh: () => Promise<void>;
  save: (
    content: RoomProjectContent,
    options?: { id?: string; generatedRenders?: unknown[] },
  ) => Promise<RoomProject>;
  remove: (id: string) => Promise<void>;
}

export function useProjectsData(): ProjectsData {
  const isClient = useIsClient();
  const configured = isSupabaseConfigured();

  // Local store: synchronous, already handles cross-tab updates.
  const localProjects = useProjects();

  // Cloud store: asynchronous, refreshed through an external subscription.
  const cloud: CloudSnapshot = useSyncExternalStore(
    subscribeCloudProjects,
    getCloudSnapshot,
    getCloudServerSnapshot,
  );

  const refresh = useCallback(async () => {
    if (!configured) return;
    await refreshCloudProjects();
  }, [configured]);

  // Kick off the first cloud fetch. This synchronises with an external system;
  // it does not call `setState`, so it cannot cascade renders.
  useEffect(() => {
    if (!isClient || !configured) return;
    void refreshCloudProjects();
  }, [isClient, configured]);

  // Re-fetch whenever the auth state changes (sign in, sign out, refresh).
  useEffect(() => {
    if (!isClient || !configured) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data } = supabase.auth.onAuthStateChange(() => {
      void refreshCloudProjects();
    });

    return () => data.subscription.unsubscribe();
  }, [isClient, configured]);

  const isCloud = configured && cloud.signedInEmail !== null;
  const source: ProjectsSource = !configured ? "local" : isCloud ? "cloud" : "guest";

  const userProjects = isCloud ? cloud.projects : localProjects;

  const save = useCallback(
    async (content: RoomProjectContent, options: { id?: string; generatedRenders?: unknown[] } = {}) => {
      if (isCloud) {
        const project = await saveCloudProject(content, options);
        await refreshCloudProjects();
        return project;
      }

      const project = getProjectsRepository().save(content, options);
      // Nudge the local store so every subscriber re-reads.
      window.dispatchEvent(new Event("ai-room-planner:projects-changed"));
      return project;
    },
    [isCloud],
  );

  const remove = useCallback(
    async (id: string) => {
      if (isCloud) {
        await deleteCloudProject(id);
        await refreshCloudProjects();
        return;
      }

      getProjectsRepository().remove(id);
      window.dispatchEvent(new Event("ai-room-planner:projects-changed"));
    },
    [isCloud],
  );

  const isLoading = !isClient || (configured && cloud.status === "loading") ||
    (configured && cloud.status === "idle");

  // The local repository already attaches demos, and a cloud refresh may have
  // been merged earlier, so this must be idempotent: attaching demos again skips
  // ids that are already present instead of appending a second copy. Memoised so
  // its reference only changes when the underlying data does, which keeps the
  // dashboard's own `useMemo` chain stable.
  const projects = useMemo(
    () => mergeProjectsWithDemos(userProjects, DEMO_PROJECTS),
    [userProjects],
  );

  return {
    projects,
    source,
    isLoading,
    error: cloud.error,
    signedInEmail: cloud.signedInEmail,
    refresh,
    save,
    remove,
  };
}
