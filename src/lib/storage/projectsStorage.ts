import { DEMO_PROJECTS, getDemoProject } from "@/data/demoProjects";
import { dedupeProjectsById, mergeProjectsWithDemos } from "./projectMerge";
import type {
  ProjectKind,
  RoomProject,
  RoomProjectContent,
} from "@/types/architecture";
import { createEmptyProjectContent } from "@/types/architecture";

/**
 * Project persistence, currently backed by `localStorage`.
 *
 * ## Why this is an interface
 *
 * Phase 3 replaces this with Supabase. The UI must not know or care. Every
 * component talks to the `ProjectsRepository` interface below, so swapping the
 * implementation is a one-line change in `getProjectsRepository()` and nothing
 * else in the app needs to move.
 *
 * The interface is deliberately **synchronous**. `localStorage` is synchronous,
 * and making it async now would push awkward loading states into every component
 * for no benefit. When Supabase arrives, either the repository keeps a warmed
 * in-memory cache (sync reads, background writes) or the interface gains async
 * variants at that point — a change confined to this file and its callers.
 *
 * ## What is stored
 *
 * Only user drafts go to `localStorage`. Demo projects are code (`demoProjects.ts`)
 * and are merged in on read, so they can never be edited or deleted, and they
 * cost no storage quota.
 */

/** Exported so tests can stage a stale payload without duplicating the literal. */
export const PROJECTS_STORAGE_KEY = "ai-room-planner:projects:v1";

const STORAGE_KEY = PROJECTS_STORAGE_KEY;
const WIZARD_DRAFT_KEY = "ai-room-planner:wizard-draft:v1";
const SCHEMA_VERSION = 1;

/**
 * Event dispatched on the same tab after any write.
 *
 * Declared here (next to the writer) and subscribed to by `projectsStore.ts`.
 * The `storage` DOM event only fires in *other* tabs, so a same-tab signal is
 * required as well.
 */
export const PROJECTS_CHANGED_EVENT = "ai-room-planner:projects-changed";

/** A persisted envelope, so the format can be migrated later. */
interface StoredEnvelope {
  version: number;
  projects: RoomProject[];
}

/** An in-progress wizard session, so a reload does not lose work. */
export interface WizardDraft {
  content: RoomProjectContent;
  /** Index into `DESIGNER_STEPS`. */
  stepIndex: number;
  /** Set when the user is editing an existing draft rather than creating one. */
  editingId: string | null;
  savedAt: string;
}

export interface ProjectsRepository {
  /** User drafts plus demo projects, newest first. */
  list(): RoomProject[];
  /** A single project, draft or demo. */
  get(id: string): RoomProject | null;
  /** Create or update a draft. Returns the stored project. */
  save(
    content: RoomProjectContent,
    options?: { id?: string; generatedRenders?: unknown[] },
  ): RoomProject;
  /** Delete a draft. Demo projects are never deletable. */
  remove(id: string): boolean;
  /** Remove every user draft. Demo projects survive. */
  clearDrafts(): void;
}

export class ProjectsStorageError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "ProjectsStorageError";
  }
}

/** True when `localStorage` is usable (not in SSR, not blocked by the browser). */
export function isStorageAvailable(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const probeKey = "__arp_probe__";
    window.localStorage.setItem(probeKey, "1");
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

function readEnvelope(): StoredEnvelope {
  if (!isStorageAvailable()) {
    return { version: SCHEMA_VERSION, projects: [] };
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return { version: SCHEMA_VERSION, projects: [] };
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "projects" in parsed &&
      Array.isArray((parsed as StoredEnvelope).projects)
    ) {
      const envelope = parsed as StoredEnvelope;
      // Ignore anything that is not a draft: demos must come from code only.
      // De-duplicate on read as well, so a payload written by an older build (or
      // by two tabs at once) can never surface the same id twice.
      const projects = dedupeProjectsById(
        envelope.projects.filter(
          (project): project is RoomProject =>
            typeof project === "object" &&
            project !== null &&
            typeof project.id === "string" &&
            project.kind === "draft",
        ),
      );

      return { version: SCHEMA_VERSION, projects };
    }
  } catch {
    // Corrupt payload: fall through and start clean rather than crashing the app.
  }

  return { version: SCHEMA_VERSION, projects: [] };
}

function writeEnvelope(envelope: StoredEnvelope): void {
  if (!isStorageAvailable()) {
    throw new ProjectsStorageError(
      "This browser is blocking local storage, so the project could not be saved.",
    );
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  } catch (error) {
    // QuotaExceededError is the common case: a large photo pushed us over ~5 MB.
    throw new ProjectsStorageError(
      "There is no space left in browser storage. Remove a draft or replace the photo with a smaller one.",
      error,
    );
  }

  // Tell the external store (and any open tab) that the data changed.
  window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
}

function sortNewestFirst(projects: RoomProject[]): RoomProject[] {
  return [...projects].sort((a, b) => {
    const aTime = Date.parse(a.updatedAt);
    const bTime = Date.parse(b.updatedAt);
    return (Number.isNaN(bTime) ? 0 : bTime) - (Number.isNaN(aTime) ? 0 : aTime);
  });
}

/** `localStorage`-backed implementation. */
export const localProjectsRepository: ProjectsRepository = {
  list() {
    const drafts = readEnvelope().projects;
    // Attaching demos is idempotent: a demo whose id already exists is skipped,
    // so repeated reads (Strict Mode double-mount, a re-render, another tab)
    // always yield one entry per id.
    return sortNewestFirst(mergeProjectsWithDemos(drafts, DEMO_PROJECTS));
  },

  get(id) {
    const demo = getDemoProject(id);
    if (demo) return demo;

    return readEnvelope().projects.find((project) => project.id === id) ?? null;
  },

  save(content, options) {
    const envelope = readEnvelope();
    const now = new Date().toISOString();
    const existingId = options?.id;
    const existingIndex = existingId
      ? envelope.projects.findIndex((project) => project.id === existingId)
      : -1;

    if (existingIndex >= 0) {
      const previous = envelope.projects[existingIndex];
      const updated: RoomProject = {
        ...content,
        id: previous.id,
        kind: "draft",
        createdAt: previous.createdAt,
        updatedAt: now,
        // Keep previously saved renders unless the caller supplies new ones.
        generatedRenders: options?.generatedRenders ?? previous.generatedRenders ?? [],
      };

      const projects = [...envelope.projects];
      projects[existingIndex] = updated;
      // Dedupe before writing: an update must also repair a payload that already
      // holds two copies of this id from an earlier build.
      writeEnvelope({
        version: SCHEMA_VERSION,
        projects: dedupeProjectsById(projects),
      });
      return updated;
    }

    const created: RoomProject = {
      ...content,
      id: createDraftId(),
      kind: "draft" satisfies ProjectKind,
      createdAt: now,
      updatedAt: now,
      generatedRenders: options?.generatedRenders ?? [],
    };

    writeEnvelope({
      version: SCHEMA_VERSION,
      projects: dedupeProjectsById([...envelope.projects, created]),
    });

    return created;
  },

  remove(id) {
    const envelope = readEnvelope();
    const projects = envelope.projects.filter((project) => project.id !== id);

    if (projects.length === envelope.projects.length) return false;

    writeEnvelope({ version: SCHEMA_VERSION, projects });
    return true;
  },

  clearDrafts() {
    writeEnvelope({ version: SCHEMA_VERSION, projects: [] });
  },
};

function createDraftId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  // Fallback for older browsers; collisions are not a practical concern here.
  return `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * The single place that decides which backend is in use.
 * Phase 3 swaps the return value here and nothing else changes.
 */
export function getProjectsRepository(): ProjectsRepository {
  return localProjectsRepository;
}

// --- Wizard draft persistence ---------------------------------------------

/** Persist an in-progress wizard session so a reload does not lose the work. */
export function saveWizardDraft(draft: WizardDraft): void {
  if (!isStorageAvailable()) return;

  try {
    window.localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Losing an autosave is not worth interrupting the user for.
  }
}

/** Read the last wizard session, or `null` when there is none. */
export function loadWizardDraft(): WizardDraft | null {
  if (!isStorageAvailable()) return null;

  const raw = window.localStorage.getItem(WIZARD_DRAFT_KEY);
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "content" in parsed &&
      "stepIndex" in parsed
    ) {
      const draft = parsed as WizardDraft;

      if (
        typeof draft.content === "object" &&
        draft.content !== null &&
        typeof draft.stepIndex === "number"
      ) {
        return {
          content: { ...createEmptyProjectContent(), ...draft.content },
          stepIndex: clampStepIndex(draft.stepIndex),
          editingId: typeof draft.editingId === "string" ? draft.editingId : null,
          savedAt: typeof draft.savedAt === "string" ? draft.savedAt : new Date().toISOString(),
        };
      }
    }
  } catch {
    // Corrupt draft: discard it rather than blocking the designer.
  }

  return null;
}

/** Remove the saved wizard session. */
export function clearWizardDraft(): void {
  if (!isStorageAvailable()) return;
  window.localStorage.removeItem(WIZARD_DRAFT_KEY);
}

function clampStepIndex(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(4, Math.max(0, Math.trunc(value)));
}
