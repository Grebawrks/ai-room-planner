"use client";

import { AlertTriangle, Cloud, FilterX, HardDrive, Loader2, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { getInteriorStyle, INTERIOR_STYLES } from "@/data/interiorStyles";
import { getRoomType, ROOM_TYPES } from "@/data/roomCatalog";
import { calculateFloorArea } from "@/lib/architecture/validation";
import { useProjectsData } from "@/lib/storage/useProjectsData";
import { cn } from "@/lib/utils";
import type { RoomTypeId, StyleId } from "@/types/architecture";

type RoomTypeFilter = RoomTypeId | "all";
type StyleFilter = StyleId | "all";

/**
 * My Projects dashboard.
 *
 * Reads through `useProjectsData`, which transparently switches between the
 * cloud (Supabase) and local (localStorage) backends. This component never
 * knows which one is active beyond the small source badge, so swapping the
 * backend required no changes to the rendering logic.
 */
export function ProjectsDashboard() {
  const { projects, source, isLoading, error, remove } = useProjectsData();

  const [search, setSearch] = useState("");
  const [roomTypeFilter, setRoomTypeFilter] = useState<RoomTypeFilter>("all");
  const [styleFilter, setStyleFilter] = useState<StyleFilter>("all");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter((project) => {
      if (query.length > 0 && !project.name.toLowerCase().includes(query)) return false;
      if (roomTypeFilter !== "all" && project.roomType !== roomTypeFilter) return false;
      if (styleFilter !== "all" && project.style.styleId !== styleFilter) return false;
      return true;
    });
  }, [projects, search, roomTypeFilter, styleFilter]);

  const draftCount = projects.filter((project) => project.kind === "draft").length;
  const demoCount = projects.length - draftCount;
  const hasActiveFilters =
    search.trim().length > 0 || roomTypeFilter !== "all" || styleFilter !== "all";

  async function handleDelete(id: string) {
    setDeletingId(id);
    setDeleteError(null);

    try {
      await remove(id);
      setConfirmingId(null);
    } catch (cause) {
      setDeleteError(
        cause instanceof Error ? cause.message : "The project could not be deleted.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function clearFilters() {
    setSearch("");
    setRoomTypeFilter("all");
    setStyleFilter("all");
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16">
        <Loader2 aria-hidden="true" className="text-muted-foreground size-4 animate-spin" />
        <p className="text-muted-foreground text-sm">Loading projects…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* --- Notices -------------------------------------------------------- */}
      {error ? (
        <p
          role="alert"
          className="border-danger/40 bg-danger/5 text-danger flex items-start gap-2 rounded-lg border p-3 text-sm"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}

      {deleteError ? (
        <p
          role="alert"
          className="border-danger/40 bg-danger/5 text-danger flex items-start gap-2 rounded-lg border p-3 text-sm"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {deleteError}
        </p>
      ) : null}

      {/* --- Summary -------------------------------------------------------- */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Saved projects" value={draftCount} />
        <Stat label="Demo projects" value={demoCount} />
        <Stat label="Showing" value={filtered.length} />
        <div className="border-border-subtle bg-surface rounded-lg border p-3">
          <dt className="text-muted-foreground text-xs">Storage</dt>
          <dd className="flex items-center gap-1.5 text-sm font-medium">
            {source === "cloud" ? (
              <>
                <Cloud aria-hidden="true" className="size-3.5" />
                Cloud
              </>
            ) : (
              <>
                <HardDrive aria-hidden="true" className="size-3.5" />
                This browser
              </>
            )}
          </dd>
        </div>
      </dl>

      {/* --- Toolbar -------------------------------------------------------- */}
      <div className="border-border-subtle bg-surface flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="project-search" className="text-xs font-medium">
            Search
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              id="project-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by project name"
              className="pl-9"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5 sm:w-44">
          <label htmlFor="room-type-filter" className="text-xs font-medium">
            Room type
          </label>
          <Select
            id="room-type-filter"
            value={roomTypeFilter}
            onChange={(event) => setRoomTypeFilter(event.target.value as RoomTypeFilter)}
          >
            <option value="all">All rooms</option>
            {ROOM_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5 sm:w-44">
          <label htmlFor="style-filter" className="text-xs font-medium">
            Style
          </label>
          <Select
            id="style-filter"
            value={styleFilter}
            onChange={(event) => setStyleFilter(event.target.value as StyleFilter)}
          >
            <option value="all">All styles</option>
            {INTERIOR_STYLES.map((style) => (
              <option key={style.id} value={style.id}>
                {style.label}
              </option>
            ))}
          </Select>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          disabled={!hasActiveFilters}
          className="sm:mb-0.5"
        >
          <FilterX aria-hidden="true" className="size-4" />
          Clear
        </Button>
      </div>

      {/* --- List ----------------------------------------------------------- */}
      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Design your first room and it will appear here."
          action={
            <ButtonLink href="/designer" size="sm">
              <Plus aria-hidden="true" className="size-4" />
              Open the designer
            </ButtonLink>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No projects match these filters"
          description="Try a different search term, or clear the filters to see everything again."
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              <FilterX aria-hidden="true" className="size-4" />
              Clear filters
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const roomType = getRoomType(project.roomType);
            const style = getInteriorStyle(project.style.styleId);
            const area = calculateFloorArea(project.dimensions);
            const isDraft = project.kind === "draft";
            const isDeleting = deletingId === project.id;

            return (
              <li key={project.id}>
                <article className="border-border-subtle bg-surface flex h-full flex-col rounded-xl border shadow-sm">
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base leading-snug font-semibold">
                        <Link
                          href={`/projects/${project.id}`}
                          className="hover:text-primary transition-colors"
                        >
                          {project.name}
                        </Link>
                      </h3>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                          isDraft
                            ? "bg-primary/10 text-primary"
                            : "bg-surface-muted text-muted-foreground",
                        )}
                      >
                        {isDraft ? "Draft" : "Demo"}
                      </span>
                    </div>

                    <p className="text-muted-foreground text-xs">
                      {roomType.label} · {style.label}
                    </p>

                    <dl className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Size</dt>
                        <dd className="font-medium tabular-nums">
                          {project.dimensions.widthM} × {project.dimensions.lengthM} m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Floor area</dt>
                        <dd className="font-medium tabular-nums">{area} m²</dd>
                      </div>
                    </dl>

                    <div className="flex gap-1" aria-hidden="true">
                      {style.palette.slice(0, 5).map((swatch) => (
                        <span
                          key={swatch.hex}
                          title={`${swatch.name} ${swatch.hex}`}
                          className="border-border-subtle size-4 rounded border"
                          style={{ backgroundColor: swatch.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="border-border-subtle flex items-center justify-between gap-2 border-t px-5 py-3">
                    <ButtonLink
                      href={`/projects/${project.id}`}
                      variant="secondary"
                      size="sm"
                    >
                      View details
                    </ButtonLink>

                    {isDraft ? (
                      confirmingId === project.id ? (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => void handleDelete(project.id)}
                            disabled={isDeleting}
                          >
                            {isDeleting ? "Deleting…" : "Delete"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmingId(null)}
                            disabled={isDeleting}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmingId(project.id)}
                          aria-label={`Delete ${project.name}`}
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                      )
                    ) : (
                      <span className="text-muted-foreground text-[11px]">Read-only</span>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-border-subtle bg-surface rounded-lg border p-3">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: React.ReactNode;
}) {
  return (
    <div className="border-border-subtle bg-surface flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="text-muted-foreground max-w-md text-sm">{description}</p>
      {action}
    </div>
  );
}
