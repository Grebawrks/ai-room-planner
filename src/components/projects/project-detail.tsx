"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Info,
  Loader2,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import { RenderBreakdown } from "@/components/studio/render-breakdown";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getInteriorStyle } from "@/data/interiorStyles";
import {
  getBudgetTier,
  getNaturalLight,
  getRoomType,
  getStructuralConstraint,
} from "@/data/roomCatalog";
import { formatFileSize } from "@/lib/architecture/photo";
import {
  calculateFloorArea,
  calculatePerimeter,
  calculateVolume,
  countFurnitureItems,
  runSpatialChecks,
} from "@/lib/architecture/validation";
import { downloadFilename, type SliderViewMode } from "@/lib/studio/slider";
import { downloadDataUrl } from "@/lib/studio/imagePayload";
import { getProjectPhotoPath, getSignedPhotoUrl } from "@/lib/storage/cloudProjects";
import { sanitizeRenders } from "@/lib/storage/renderStorage";
import { useProjectsData } from "@/lib/storage/useProjectsData";
import { cn } from "@/lib/utils";
import type { SpatialNote } from "@/types/architecture";
import type { GeneratedRender } from "@/types/studio";

const SEVERITY_STYLES: Record<SpatialNote["severity"], string> = {
  error: "border-danger/40 bg-danger/10 text-danger",
  warning: "border-warning/40 bg-warning/10 text-warning",
  info: "border-border-subtle bg-surface-muted text-muted-foreground",
};

const SEVERITY_ICONS = {
  error: AlertTriangle,
  warning: AlertTriangle,
  info: Info,
} as const;

/**
 * Full detail view for one project, styled as a gallery catalogue entry.
 *
 * When a project has saved renders it leads with the before/after slider and a
 * variation strip; otherwise it falls back to the reference photo and specs.
 */
export function ProjectDetail({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { projects, source, isLoading, remove } = useProjectsData();

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [activeRenderId, setActiveRenderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<SliderViewMode>("split");
  const [signedPhotoUrl, setSignedPhotoUrl] = useState<string | null>(null);

  const project = projects.find((entry) => entry.id === projectId) ?? null;
  const isCloud = source === "cloud";

  const renders: GeneratedRender[] = sanitizeRenders(project?.generatedRenders);
  const activeRender = renders.find((render) => render.id === activeRenderId) ?? renders[0] ?? null;

  const photoUrl = project?.photo?.dataUrl ?? signedPhotoUrl;

  useEffect(() => {
    if (!isCloud || !projectId) return;

    let cancelled = false;

    void (async () => {
      const path = await getProjectPhotoPath(projectId);
      const url = await getSignedPhotoUrl(path);
      if (!cancelled) setSignedPhotoUrl(url);
    })();

    return () => {
      cancelled = true;
    };
  }, [isCloud, projectId]);

  async function handleDelete() {
    if (!project) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await remove(project.id);
      router.push("/projects");
    } catch (cause) {
      setDeleteError(
        cause instanceof Error ? cause.message : "The project could not be deleted.",
      );
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24">
        <Loader2 aria-hidden="true" className="text-muted-foreground size-4 animate-spin" />
        <p className="text-muted-foreground font-mono text-xs">Loading project…</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-start gap-3 py-16">
        <h1 className="font-editorial text-2xl font-semibold">Project not found</h1>
        <p className="text-muted-foreground max-w-prose text-xs">
          It may have been deleted, or it belongs to a different account. Local drafts live in
          one browser only.
        </p>
        <ButtonLink href="/projects" variant="secondary" size="sm">
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Back to My Projects
        </ButtonLink>
      </div>
    );
  }

  const roomType = getRoomType(project.roomType);
  const style = getInteriorStyle(project.style.styleId);
  const budget = getBudgetTier(project.style.budgetTier);
  const light = getNaturalLight(project.naturalLight);

  const area = calculateFloorArea(project.dimensions);
  const volume = calculateVolume(project.dimensions);
  const perimeter = calculatePerimeter(project.dimensions);
  const notes = runSpatialChecks(project);

  const furnitureCount =
    countFurnitureItems(project.style.preferredFurniture) +
    countFurnitureItems(project.existingFurniture);

  const isDraft = project.kind === "draft";

  return (
    <div className="flex flex-col gap-5">
      <ButtonLink href="/projects" variant="ghost" size="sm" className="-ml-2 w-fit">
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        All projects
      </ButtonLink>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-editorial text-2xl font-semibold sm:text-3xl">
              {project.name}
            </h1>
            <span
              className={cn(
                "rounded border px-1.5 py-0.5 font-mono text-[9px] tracking-wide uppercase",
                isDraft
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border-subtle bg-surface-muted text-muted-foreground",
              )}
            >
              {isDraft ? "Draft" : "Demo"}
            </span>
          </div>
          <p className="text-muted-foreground font-mono text-[10px]">
            {roomType.label} · {style.label} · {budget.label} ·{" "}
            {new Date(project.updatedAt).toLocaleDateString()}
          </p>
        </div>

        {isDraft ? (
          confirmingDelete ? (
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void handleDelete()}
                  disabled={isDeleting}
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                  {isDeleting ? "Deleting…" : "Confirm"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
              </div>
              {deleteError ? (
                <p role="alert" className="text-danger text-[10px]">
                  {deleteError}
                </p>
              ) : null}
            </div>
          ) : (
            <Button variant="danger" size="sm" onClick={() => setConfirmingDelete(true)}>
              <Trash2 aria-hidden="true" className="size-3.5" />
              Delete
            </Button>
          )
        ) : (
          <p className="text-muted-foreground font-mono text-[10px] uppercase">
            demo · read-only
          </p>
        )}
      </header>

      {/* Renders */}
      {activeRender ? (
        <section className="flex flex-col gap-3">
          <BeforeAfterSlider
            beforeSrc={photoUrl ?? activeRender.dataUrl}
            afterSrc={activeRender.dataUrl}
            beforeAlt={`${project.name} before`}
            afterAlt={`${project.name} redesign`}
            mode={viewMode}
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {(["split", "after", "before"] as const).map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => setViewMode(entry)}
                className={cn(
                  "rounded border px-2.5 py-1 font-mono text-[10px] tracking-wide uppercase transition-colors",
                  viewMode === entry
                    ? "border-primary/40 bg-accent-soft text-primary"
                    : "border-border-subtle text-muted-foreground hover:border-border-strong hover:text-foreground",
                )}
              >
                {entry}
              </button>
            ))}

            <span className="bg-border-subtle mx-1 h-4 w-px" aria-hidden="true" />

            <button
              type="button"
              onClick={() =>
                downloadDataUrl(
                  activeRender.dataUrl,
                  downloadFilename(`${project.name} ${activeRender.mode}`),
                )
              }
              className="border-border-subtle text-muted-foreground hover:text-foreground flex items-center gap-1 rounded border px-2.5 py-1 font-mono text-[10px] tracking-wide uppercase transition-colors"
            >
              <Download aria-hidden="true" className="size-3" />
              PNG
            </button>
          </div>

          {renders.length > 1 ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-muted-foreground font-mono text-[10px] tracking-wide uppercase">
                Variations · {renders.length}
              </span>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {renders.map((render, index) => (
                  <button
                    key={render.id}
                    type="button"
                    onClick={() => setActiveRenderId(render.id)}
                    className={cn(
                      "shrink-0 overflow-hidden rounded border transition-all",
                      activeRender.id === render.id
                        ? "border-primary ring-primary/40 ring-1"
                        : "border-border-subtle hover:border-border-strong",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- stored data URL */}
                    <img
                      src={render.dataUrl}
                      alt={`Variation ${renders.length - index}`}
                      className="h-14 w-20 object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : photoUrl ? (
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Reference photo</CardTitle>
          </CardHeader>
          <CardContent>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed or data URL */}
            <img
              src={photoUrl}
              alt={`Reference photo for ${project.name}`}
              className="border-border-subtle max-h-96 w-full rounded-lg border object-contain"
            />
            {project.photo ? (
              <p className="text-muted-foreground mt-2 font-mono text-[10px]">
                {project.photo.widthPx} × {project.photo.heightPx} px · original{" "}
                {formatFileSize(project.photo.originalSizeBytes)}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Architectural specs</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-1.5 text-xs">
              <Row label="Type" value={roomType.label} />
              <Row
                label="Width × length"
                value={`${project.dimensions.widthM} × ${project.dimensions.lengthM} m`}
              />
              <Row
                label="Ceiling"
                value={
                  project.dimensions.ceilingHeightM !== null
                    ? `${project.dimensions.ceilingHeightM} m`
                    : "not set"
                }
              />
              <Row label="Floor area" value={area > 0 ? `${area} m²` : "—"} />
              <Row label="Volume" value={volume !== null ? `${volume} m³` : "—"} />
              <Row label="Perimeter" value={perimeter > 0 ? `${perimeter} m` : "—"} />
              <Row
                label="Openings"
                value={`${project.openings.doors} door${project.openings.doors === 1 ? "" : "s"}, ${project.openings.windows} window${project.openings.windows === 1 ? "" : "s"}`}
              />
              <Row label="Daylight" value={light.label} />
              <Row
                label="Constraints"
                value={
                  project.constraints.length === 0
                    ? "none"
                    : project.constraints
                        .map((id) => getStructuralConstraint(id).label)
                        .join(", ")
                }
              />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{style.label}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <dl className="flex flex-col gap-1.5 text-xs">
              <Row label="Budget" value={budget.label} />
              <Row
                label="Furniture"
                value={`${furnitureCount} item${furnitureCount === 1 ? "" : "s"}`}
              />
              {project.existingFurniture ? (
                <Row label="Keeping" value={project.existingFurniture} />
              ) : null}
              {project.style.colorPreferences ? (
                <Row label="Colours" value={project.style.colorPreferences} />
              ) : null}
            </dl>

            <div className="flex flex-wrap gap-1.5">
              {style.palette.map((swatch) => (
                <span
                  key={swatch.hex}
                  title={`${swatch.name} ${swatch.hex}`}
                  className="border-border-subtle size-5 rounded border"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>

            <p className="text-muted-foreground font-mono text-[10px] leading-relaxed">
              {style.signatureMaterials.join(" · ")}
            </p>
          </CardContent>
        </Card>
      </div>

      {activeRender ? (
        <Card>
          <CardHeader>
            <CardTitle>Render breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <RenderBreakdown render={activeRender} content={project} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Spatial checks</CardTitle>
        </CardHeader>
        <CardContent>
          {notes.length === 0 ? (
            <p className="text-success text-xs">No issues found with these numbers.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {notes.map((note) => {
                const Icon = SEVERITY_ICONS[note.severity];

                return (
                  <li
                    key={note.id}
                    className={cn(
                      "flex items-start gap-1.5 rounded border px-2 py-1.5 text-[10px] leading-relaxed",
                      SEVERITY_STYLES[note.severity],
                    )}
                  >
                    <Icon aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                    <span>
                      <span className="font-medium">{note.title}</span> — {note.detail}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="text-right font-medium break-words">{value}</dd>
    </div>
  );
}
