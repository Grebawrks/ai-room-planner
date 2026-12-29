"use client";

import {
  AlertTriangle,
  Cloud,
  FilterX,
  HardDrive,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import { getInteriorStyle, INTERIOR_STYLES } from "@/data/interiorStyles";
import { getRoomType, ROOM_TYPES } from "@/data/roomCatalog";
import { calculateFloorArea } from "@/lib/architecture/validation";
import { dedupeProjectsById } from "@/lib/storage/projectMerge";
import { useProjectsData } from "@/lib/storage/useProjectsData";
import { cn } from "@/lib/utils";
import type { RoomTypeId, StyleId } from "@/types/architecture";

type RoomTypeFilter = RoomTypeId | "all";
type StyleFilter = StyleId | "all";

/**
 * My Projects dashboard, styled as a gallery index.
 *
 * Each card is a mounted print: photograph first, then a caption block with the
 * numbers. The stat strip is deliberately plain — a spreadsheet header, not a
 * dashboard of coloured tiles.
 */
export function ProjectsDashboard() {
  const { projects, source, isLoading, error, remove } = useProjectsData();

  const [search, setSearch] = useState("");
  const [roomTypeFilter, setRoomTypeFilter] = useState<RoomTypeFilter>("all");
  const [styleFilter, setStyleFilter] = useState<StyleFilter>("all");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // De-duplicate immediately before rendering. Every upstream layer already
  // aims for one entry per id, but this is the component that hands the cards
  // their React `key`, so it guarantees the invariant itself instead of trusting
  // a caller. A stale `localStorage` payload or a Strict Mode double-mount can
  // therefore never produce two cards with the same key.
  const uniqueProjects = useMemo(() => dedupeProjectsById(projects), [projects]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return uniqueProjects.filter((project) => {
      if (query.length > 0 && !project.name.toLowerCase().includes(query)) return false;
      if (roomTypeFilter !== "all" && project.roomType !== roomTypeFilter) return false;
      if (styleFilter !== "all" && project.style.styleId !== styleFilter) return false;
      return true;
    });
  }, [uniqueProjects, search, roomTypeFilter, styleFilter]);

  const draftCount = uniqueProjects.filter((project) => project.kind === "draft").length;
  const demoCount = uniqueProjects.length - draftCount;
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
      <div className="flex items-center justify-center gap-2 py-24">
        <Loader2 aria-hidden="true" className="text-primary size-4 animate-spin" />
        <p className="text-muted-foreground font-mono text-xs">Loading projects…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <p
          role="alert"
          className="border-danger/30 bg-danger/8 text-danger flex items-start gap-2 rounded-xl border p-3.5 text-xs"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}

      {deleteError ? (
        <p
          role="alert"
          className="border-danger/30 bg-danger/8 text-danger flex items-start gap-2 rounded-xl border p-3.5 text-xs"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {deleteError}
        </p>
      ) : null}

      {/* Summary */}
      <dl className="border-border-subtle bg-surface grid grid-cols-2 gap-px overflow-hidden rounded-xl border sm:grid-cols-4">
        <Stat label="Saved" value={String(draftCount)} />
        <Stat label="Demos" value={String(demoCount)} />
        <Stat label="Showing" value={String(filtered.length)} />
        <div className="bg-surface p-4">
          <dt className="text-muted-foreground font-mono text-[9px] tracking-[0.16em] uppercase">
            Storage
          </dt>
          <dd className="flex items-center gap-1.5 text-sm font-medium">
            {source === "cloud" ? (
              <>
                <Cloud aria-hidden="true" className="text-primary size-3.5" />
                Cloud
              </>
            ) : (
              <>
                <HardDrive aria-hidden="true" className="text-primary size-3.5" />
                Browser
              </>
            )}
          </dd>
        </div>
      </dl>

      {/* Toolbar */}
      <div className="border-border-subtle bg-surface flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="project-search" className="text-[11px] font-medium">
            Search
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
            />
            <Input
              id="project-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name"
              className="h-9 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5 sm:w-40">
          <label htmlFor="room-type-filter" className="text-[11px] font-medium">
            Room
          </label>
          <Select
            id="room-type-filter"
            value={roomTypeFilter}
            onChange={(event) => setRoomTypeFilter(event.target.value as RoomTypeFilter)}
            className="h-9 text-xs"
          >
            <option value="all">All rooms</option>
            {ROOM_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5 sm:w-40">
          <label htmlFor="style-filter" className="text-[11px] font-medium">
            Style
          </label>
          <Select
            id="style-filter"
            value={styleFilter}
            onChange={(event) => setStyleFilter(event.target.value as StyleFilter)}
            className="h-9 text-xs"
          >
            <option value="all">All styles</option>
            {INTERIOR_STYLES.map((style) => (
              <option key={style.id} value={style.id}>
                {style.label}
              </option>
            ))}
          </Select>
        </div>

        <Button variant="ghost" size="sm" onClick={clearFilters} disabled={!hasActiveFilters}>
          <FilterX aria-hidden="true" className="size-3.5" />
          Clear
        </Button>
      </div>

      {/* List */}
      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Design your first room and it will appear here."
          action={
            <ButtonLink href="/designer" size="sm">
              <Plus aria-hidden="true" className="size-3.5" />
              Open the Studio
            </ButtonLink>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Nothing matches these filters"
          description="Try a different search, or clear the filters."
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              <FilterX aria-hidden="true" className="size-3.5" />
              Clear filters
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const roomType = getRoomType(project.roomType);
            const style = getInteriorStyle(project.style.styleId);
            const area = calculateFloorArea(project.dimensions);
            const isDraft = project.kind === "draft";
            const isDeleting = deletingId === project.id;
            const renders = Array.isArray(project.generatedRenders)
              ? project.generatedRenders
              : [];
            const latestRender = renders[0] as { dataUrl?: string } | undefined;

            return (
              <li key={project.id}>
                <article className="border-border-subtle bg-surface hover:border-border-strong flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-200 hover:shadow-[0_16px_40px_-24px_rgb(24_23_21/0.28)]">
                  {latestRender?.dataUrl ? (
                    <Link href={`/projects/${project.id}`} className="block">
                      <BeforeAfterSlider
                        beforeSrc={latestRender.dataUrl}
                        afterSrc={latestRender.dataUrl}
                        mode="after"
                        compact
                        className="rounded-none border-0 border-b"
                      />
                    </Link>
                  ) : (
                    // No render yet: show the style photograph, not an empty box.
                    <Link
                      href={`/projects/${project.id}`}
                      className="bg-surface-muted block aspect-[3/2] overflow-hidden"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- local static photo */}
                      <img
                        src={style.previewSrc}
                        alt={style.previewAlt}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </Link>
                  )}

                  <div className="flex flex-1 flex-col gap-2.5 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-editorial text-lg leading-snug font-medium">
                        <Link
                          href={`/projects/${project.id}`}
                          className="hover:text-primary transition-colors"
                        >
                          {project.name}
                        </Link>
                      </h3>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] tracking-[0.12em] uppercase",
                          isDraft
                            ? "border-primary/30 bg-accent-soft text-primary"
                            : "border-border-subtle bg-surface-muted text-muted-foreground",
                        )}
                      >
                        {isDraft ? "Draft" : "Demo"}
                      </span>
                    </div>

                    <p className="text-muted-foreground text-[11px]">
                      {roomType.label} · {style.label}
                    </p>

                    <dl className="border-border-subtle flex gap-5 border-t pt-2.5 font-mono text-[10px]">
                      <div>
                        <dt className="text-muted-foreground">size</dt>
                        <dd className="font-medium">
                          {project.dimensions.widthM}×{project.dimensions.lengthM}m
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">area</dt>
                        <dd className="font-medium">{area} m²</dd>
                      </div>
                      {renders.length > 0 ? (
                        <div>
                          <dt className="text-muted-foreground">renders</dt>
                          <dd className="text-primary font-medium">{renders.length}</dd>
                        </div>
                      ) : null}
                    </dl>

                    <div className="flex gap-1" aria-hidden="true">
                      {style.palette.slice(0, 5).map((swatch) => (
                        <span
                          key={swatch.hex}
                          title={`${swatch.name} ${swatch.hex}`}
                          className="border-border-subtle size-3.5 rounded-full border"
                          style={{ backgroundColor: swatch.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="border-border-subtle flex items-center justify-between gap-2 border-t px-5 py-2.5">
                    <ButtonLink href={`/projects/${project.id}`} variant="secondary" size="sm">
                      Open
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
                            {isDeleting ? "…" : "Delete"}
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
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </Button>
                      )
                    ) : (
                      <span className="text-muted-foreground font-mono text-[9px] uppercase">
                        read-only
                      </span>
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface p-4">
      <dt className="text-muted-foreground font-mono text-[9px] tracking-[0.16em] uppercase">
        {label}
      </dt>
      <dd className="font-technical text-xl font-medium">{value}</dd>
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
    <div className="border-border-strong flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-20 text-center">
      <h3 className="font-editorial text-xl font-medium">{title}</h3>
      <p className="text-muted-foreground max-w-sm text-xs leading-relaxed">{description}</p>
      {action}
    </div>
  );
}
