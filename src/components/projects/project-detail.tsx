"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  Info,
  Loader2,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getInteriorStyle } from "@/data/interiorStyles";
import {
  getBudgetTier,
  getNaturalLight,
  getRoomType,
  getStructuralConstraint,
} from "@/data/roomCatalog";
import { buildPromptPayload } from "@/lib/ai/promptBuilder";
import { formatFileSize } from "@/lib/architecture/photo";
import {
  calculateFloorArea,
  calculatePerimeter,
  calculateVolume,
  countFurnitureItems,
  runSpatialChecks,
} from "@/lib/architecture/validation";
import { getProjectPhotoPath, getSignedPhotoUrl } from "@/lib/storage/cloudProjects";
import { useProjectsData } from "@/lib/storage/useProjectsData";
import { cn } from "@/lib/utils";
import type { RoomProject, SpatialNote } from "@/types/architecture";

const SEVERITY_STYLES: Record<SpatialNote["severity"], string> = {
  error: "border-danger/40 bg-danger/5 text-danger",
  warning: "border-warning/40 bg-warning/5 text-warning",
  info: "border-border-subtle bg-surface-muted text-muted-foreground",
};

const SEVERITY_ICONS = {
  error: AlertTriangle,
  warning: AlertTriangle,
  info: Info,
} as const;

/**
 * Full detail view for one project.
 *
 * Works for both backends: local drafts carry their photo inline as a data URL,
 * while cloud drafts keep only a storage path and need a short-lived signed URL.
 * `useProjectPhotoUrl` hides that difference from the render tree.
 */
export function ProjectDetail({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { projects, source, isLoading, remove } = useProjectsData();

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const project = projects.find((entry) => entry.id === projectId) ?? null;
  const photoUrl = useProjectPhotoUrl(project, source === "cloud");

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
        <p className="text-muted-foreground text-sm">Loading project…</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-start gap-4 py-16">
        <h1 className="text-2xl font-semibold tracking-tight">Project not found</h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          It may have been deleted, or it belongs to a different account. Local drafts live
          in one browser only; cloud projects follow your signed-in account.
        </p>
        <ButtonLink href="/projects" variant="secondary" size="sm">
          <ArrowLeft aria-hidden="true" className="size-4" />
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
  const payload = buildPromptPayload(project);

  const furnitureCount =
    countFurnitureItems(project.style.preferredFurniture) +
    countFurnitureItems(project.existingFurniture);

  const isDraft = project.kind === "draft";

  return (
    <div className="flex flex-col gap-8">
      <ButtonLink href="/projects" variant="ghost" size="sm" className="-ml-3 w-fit">
        <ArrowLeft aria-hidden="true" className="size-4" />
        All projects
      </ButtonLink>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                isDraft
                  ? "bg-primary/10 text-primary"
                  : "bg-surface-muted text-muted-foreground",
              )}
            >
              {isDraft ? "Draft" : "Demo"}
            </span>
          </div>
          <p className="text-muted-foreground text-sm">
            {roomType.label} · {style.label} · {budget.label} budget · saved{" "}
            {new Date(project.updatedAt).toLocaleDateString()}
          </p>
        </div>

        {isDraft ? (
          confirmingDelete ? (
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void handleDelete()}
                  disabled={isDeleting}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {isDeleting ? "Deleting…" : "Confirm delete"}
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
                <p role="alert" className="text-danger text-xs">
                  {deleteError}
                </p>
              ) : null}
            </div>
          ) : (
            <Button variant="danger" size="sm" onClick={() => setConfirmingDelete(true)}>
              <Trash2 aria-hidden="true" className="size-4" />
              Delete
            </Button>
          )
        ) : (
          <p className="text-muted-foreground text-xs">Demo project · read-only</p>
        )}
      </header>

      {/* --- Reference photo ------------------------------------------------ */}
      {photoUrl ? (
        <Card>
          <CardHeader>
            <CardTitle>Reference photo</CardTitle>
            <CardDescription>
              {source === "cloud"
                ? "Loaded through a short-lived signed link, because the bucket is private."
                : project.photo
                  ? `Stored at ${project.photo.widthPx} × ${project.photo.heightPx} px, original ${formatFileSize(project.photo.originalSizeBytes)}.`
                  : "Reference image for this project."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed/data URL, not a remote optimised asset */}
            <img
              src={photoUrl}
              alt={`Reference photo for ${project.name}`}
              className="border-border-subtle max-h-96 w-full rounded-lg border object-contain"
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* --- Room ------------------------------------------------------- */}
        <Card>
          <CardHeader>
            <CardTitle>Room</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-2 text-sm">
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
                value={`${project.openings.doors} door${
                  project.openings.doors === 1 ? "" : "s"
                }, ${project.openings.windows} window${
                  project.openings.windows === 1 ? "" : "s"
                }`}
              />
              <Row label="Natural light" value={light.label} />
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

        {/* --- Style ------------------------------------------------------ */}
        <Card>
          <CardHeader>
            <CardTitle>Style</CardTitle>
            <CardDescription>{style.description}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <dl className="flex flex-col gap-2 text-sm">
              <Row label="Style" value={style.label} />
              <Row label="Budget" value={budget.label} />
              <Row
                label="Furniture"
                value={`${furnitureCount} item${furnitureCount === 1 ? "" : "s"}`}
              />
              {project.style.colorPreferences ? (
                <Row label="Colours" value={project.style.colorPreferences} />
              ) : null}
              {project.existingFurniture ? (
                <Row label="Keeping" value={project.existingFurniture} />
              ) : null}
            </dl>

            <div className="flex flex-wrap gap-1.5">
              {style.palette.map((swatch) => (
                <span
                  key={swatch.hex}
                  title={`${swatch.name} ${swatch.hex}`}
                  className="border-border-subtle size-6 rounded border"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>

            <p className="text-muted-foreground text-xs">
              <span className="text-foreground font-medium">Materials:</span>{" "}
              {style.signatureMaterials.join(", ")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* --- Preliminary checks --------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle>Preliminary spatial checks</CardTitle>
          <CardDescription>
            Automated guidance from the entered numbers, not a certified architectural
            blueprint.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {notes.length === 0 ? (
            <p className="text-success flex items-center gap-2 text-sm">
              <CheckCircle2 aria-hidden="true" className="size-4" />
              No problems found with these numbers.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {notes.map((note) => {
                const Icon = SEVERITY_ICONS[note.severity];

                return (
                  <li
                    key={note.id}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border p-3",
                      SEVERITY_STYLES[note.severity],
                    )}
                  >
                    <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <div className="flex flex-col gap-0.5">
                      <p className="text-sm font-medium">{note.title}</p>
                      <p className="text-xs opacity-90">{note.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* --- AI placeholder -------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CloudOff aria-hidden="true" className="text-muted-foreground size-4" />
            AI visualisation
          </CardTitle>
          <CardDescription>
            Not connected yet. The image API arrives in Phase 4; nothing is rendered or sent
            anywhere at this stage.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium">
              <ChevronDown
                aria-hidden="true"
                className="text-muted-foreground size-4 transition-transform group-open:rotate-180"
              />
              Show the prepared prompt
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              <pre className="bg-surface-muted border-border-subtle overflow-x-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                {payload.promptText}
              </pre>
              <details>
                <summary className="text-muted-foreground cursor-pointer text-xs font-medium">
                  Negative prompt
                </summary>
                <pre className="bg-surface-muted border-border-subtle mt-2 overflow-x-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                  {payload.negativePromptText}
                </pre>
              </details>
            </div>
          </details>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Resolve the image URL for a project.
 *
 * Local drafts already carry a data URL. Cloud drafts store only a path, so a
 * signed URL is requested once per view; the effect is cancellable to avoid a
 * state update after unmount.
 */
function useProjectPhotoUrl(
  project: RoomProject | null,
  isCloud: boolean,
): string | null {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  const inlineUrl = project?.photo?.dataUrl ?? null;
  const projectId = project?.id ?? null;

  useEffect(() => {
    if (!isCloud || !projectId) return;

    let cancelled = false;

    void (async () => {
      const path = await getProjectPhotoPath(projectId);
      const url = await getSignedPhotoUrl(path);

      if (!cancelled) setSignedUrl(url);
    })();

    return () => {
      cancelled = true;
    };
  }, [isCloud, projectId]);

  return inlineUrl ?? signedUrl;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="text-right font-medium break-words">{value}</dd>
    </div>
  );
}
