import { beforeEach, describe, expect, it } from "vitest";

import { DEMO_PROJECTS } from "@/data/demoProjects";
import { dedupeProjectsById, mergeProjectsWithDemos } from "@/lib/storage/projectMerge";
import { localProjectsRepository, PROJECTS_STORAGE_KEY } from "@/lib/storage/projectsStorage";
import {
  createEmptyProjectContent,
  type RoomProject,
  type RoomProjectContent,
} from "@/types/architecture";

/** A minimal, valid draft with a controlled id. */
function draft(id: string, overrides: Partial<RoomProject> = {}): RoomProject {
  return {
    ...createEmptyProjectContent(),
    id,
    kind: "draft",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    generatedRenders: [],
    ...overrides,
  };
}

/** Write a payload straight into `localStorage`, as an older build would have. */
function stageStoredProjects(projects: unknown[]): void {
  window.localStorage.setItem(
    PROJECTS_STORAGE_KEY,
    JSON.stringify({ version: 1, projects }),
  );
}

function idsOf(projects: readonly RoomProject[]): string[] {
  return projects.map((project) => project.id);
}

function expectUniqueIds(projects: readonly RoomProject[]): void {
  const ids = idsOf(projects);
  expect(new Set(ids).size).toBe(ids.length);
}

const DEMO_IDS = DEMO_PROJECTS.map((project) => project.id);

describe("dedupeProjectsById", () => {
  it("keeps only the first occurrence of every id and preserves order", () => {
    const result = dedupeProjectsById([
      draft("a"),
      draft("b"),
      draft("a"),
      draft("c"),
      draft("b"),
    ]);

    expect(idsOf(result)).toEqual(["a", "b", "c"]);
  });

  it("drops entries without a usable id", () => {
    const result = dedupeProjectsById([
      draft("a"),
      null,
      undefined,
      { id: "" } as RoomProject,
      draft("a"),
    ]);

    expect(idsOf(result)).toEqual(["a"]);
  });

  it("is a no-op on an already unique list", () => {
    const once = dedupeProjectsById([draft("a"), draft("b")]);
    const twice = dedupeProjectsById(once);

    expect(idsOf(twice)).toEqual(["a", "b"]);
  });

  it("returns a new array so callers never mutate their input", () => {
    const input = [draft("a")];
    const result = dedupeProjectsById(input);

    expect(result).not.toBe(input);
  });
});

describe("mergeProjectsWithDemos", () => {
  it("attaches every demo exactly once", () => {
    const merged = mergeProjectsWithDemos([draft("a")], DEMO_PROJECTS);

    expectUniqueIds(merged);
    expect(idsOf(merged)).toEqual(["a", ...DEMO_IDS]);
  });

  it("is idempotent: seeding twice equals seeding once", () => {
    const once = mergeProjectsWithDemos([draft("a")], DEMO_PROJECTS);
    const twice = mergeProjectsWithDemos(once, DEMO_PROJECTS);
    const thrice = mergeProjectsWithDemos(twice, DEMO_PROJECTS);

    expect(idsOf(thrice)).toEqual(idsOf(once));
    expectUniqueIds(thrice);
  });

  it("never appends a demo whose id a user draft already uses", () => {
    const shadowingDraft = draft(DEMO_IDS[0], { name: "My own copy" });
    const merged = mergeProjectsWithDemos([shadowingDraft], DEMO_PROJECTS);

    expectUniqueIds(merged);
    expect(merged).toHaveLength(DEMO_PROJECTS.length);
    // First wins, so the user's own project is what the UI renders.
    expect(merged[0].id).toBe(DEMO_IDS[0]);
    expect(merged[0].name).toBe("My own copy");
  });
});

describe("localProjectsRepository.list", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns one entry per id on repeated reads (Strict Mode double-mount)", () => {
    stageStoredProjects([draft("dup-1"), draft("dup-1"), draft("dup-2")]);

    const first = localProjectsRepository.list();
    const second = localProjectsRepository.list();
    const third = localProjectsRepository.list();

    expectUniqueIds(first);
    expect(idsOf(second)).toEqual(idsOf(first));
    expect(idsOf(third)).toEqual(idsOf(first));
    expect(first).toHaveLength(2 + DEMO_PROJECTS.length);
  });

  it("renders each demo exactly once even when stored drafts reuse demo ids", () => {
    stageStoredProjects([
      draft(DEMO_IDS[0]),
      draft(DEMO_IDS[0]),
      draft(DEMO_IDS[1]),
      draft("my-own-draft"),
    ]);

    const projects = localProjectsRepository.list();

    expectUniqueIds(projects);
    for (const demoId of DEMO_IDS) {
      expect(idsOf(projects).filter((id) => id === demoId)).toHaveLength(1);
    }
  });

  it("survives a payload with duplicated ids mixed among unique ones", () => {
    stageStoredProjects([
      draft("a"),
      draft("b"),
      draft("a"),
      draft("c"),
      draft("b"),
      draft("a"),
    ]);

    const projects = localProjectsRepository.list();

    expectUniqueIds(projects);
    expect(idsOf(projects).filter((id) => !DEMO_IDS.includes(id))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});

describe("localProjectsRepository.save", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("repairs a stored payload that already holds two copies of the saved id", () => {
    stageStoredProjects([draft("dup-1"), draft("dup-1")]);

    const content: RoomProjectContent = {
      ...createEmptyProjectContent(),
      name: "Updated room",
    };

    const saved = localProjectsRepository.save(content, { id: "dup-1" });
    expect(saved.id).toBe("dup-1");

    const stored = JSON.parse(
      window.localStorage.getItem(PROJECTS_STORAGE_KEY) ?? "{}",
    ) as { projects?: RoomProject[] };

    expect(stored.projects).toBeDefined();
    expectUniqueIds(stored.projects ?? []);
    expect((stored.projects ?? []).filter((entry) => entry.id === "dup-1")).toHaveLength(
      1,
    );
  });

  it("never stores a duplicate id when creating a new draft", () => {
    stageStoredProjects([draft("dup-1"), draft("dup-1")]);

    const created = localProjectsRepository.save({
      ...createEmptyProjectContent(),
      name: "Brand new room",
    });

    const stored = JSON.parse(
      window.localStorage.getItem(PROJECTS_STORAGE_KEY) ?? "{}",
    ) as { projects?: RoomProject[] };

    const ids = (stored.projects ?? []).map((entry) => entry.id);
    expectUniqueIds(stored.projects ?? []);
    expect(ids).toContain(created.id);
  });

  it("keeps list() unique after a save on a duplicate payload", () => {
    stageStoredProjects([draft("dup-1"), draft("dup-1")]);

    localProjectsRepository.save({ ...createEmptyProjectContent(), name: "Room" }, {
      id: "dup-1",
    });

    expectUniqueIds(localProjectsRepository.list());
  });
});
