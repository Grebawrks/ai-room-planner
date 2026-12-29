"use client";

import { AlertTriangle, CheckCircle2, Info, ShieldQuestion } from "lucide-react";

import { getInteriorStyle } from "@/data/interiorStyles";
import {
  getBudgetTier,
  getNaturalLight,
  getRoomType,
  getStructuralConstraint,
} from "@/data/roomCatalog";
import {
  calculateFloorArea,
  calculatePerimeter,
  calculateVolume,
  countFurnitureItems,
  runSpatialChecks,
} from "@/lib/architecture/validation";
import { formatFileSize } from "@/lib/architecture/photo";
import { cn } from "@/lib/utils";
import type { RoomProjectContent, SpatialNote } from "@/types/architecture";

interface ReviewStepProps {
  content: RoomProjectContent;
}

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

/** Step 4: review everything entered and read the preliminary spatial checks. */
export function ReviewStep({ content }: ReviewStepProps) {
  const roomType = getRoomType(content.roomType);
  const style = getInteriorStyle(content.style.styleId);
  const budget = getBudgetTier(content.style.budgetTier);
  const light = getNaturalLight(content.naturalLight);

  const area = calculateFloorArea(content.dimensions);
  const volume = calculateVolume(content.dimensions);
  const perimeter = calculatePerimeter(content.dimensions);
  const notes = runSpatialChecks(content);

  const furnitureCount =
    countFurnitureItems(content.style.preferredFurniture) +
    countFurnitureItems(content.existingFurniture);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">Review and checks</h2>
        <p className="text-muted-foreground text-sm">
          Everything below is what will be saved. The notes further down are preliminary
          spatial checks, not a certified architectural assessment.
        </p>
      </header>

      {/* --- Photo --------------------------------------------------------- */}
      {content.photo ? (
        <section className="border-border-subtle bg-surface flex flex-col gap-3 rounded-xl border p-4">
          <h3 className="text-sm font-semibold tracking-wide uppercase">
            Reference photo
          </h3>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL preview, not an optimised remote asset */}
            <img
              src={content.photo.dataUrl}
              alt={`Reference photo ${content.photo.fileName}`}
              className="border-border-subtle max-h-40 w-full rounded-lg border object-contain sm:w-64"
            />
            <dl className="flex flex-col gap-1 text-xs">
              <div className="flex gap-2">
                <dt className="text-muted-foreground">File:</dt>
                <dd className="truncate font-medium">{content.photo.fileName}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Original:</dt>
                <dd className="font-medium">
                  {formatFileSize(content.photo.originalSizeBytes)}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Stored:</dt>
                <dd className="font-medium">
                  {content.photo.widthPx} × {content.photo.heightPx} px
                </dd>
              </div>
            </dl>
          </div>
        </section>
      ) : null}

      {/* --- Summary grid -------------------------------------------------- */}
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="border-border-subtle bg-surface flex flex-col gap-3 rounded-xl border p-4">
          <h3 className="text-sm font-semibold tracking-wide uppercase">Room</h3>
          <dl className="flex flex-col gap-2 text-sm">
            <Row label="Type" value={roomType.label} />
            <Row
              label="Width × length"
              value={`${content.dimensions.widthM} × ${content.dimensions.lengthM} m`}
            />
            <Row
              label="Ceiling"
              value={
                content.dimensions.ceilingHeightM !== null
                  ? `${content.dimensions.ceilingHeightM} m`
                  : "not set"
              }
            />
            <Row label="Floor area" value={area > 0 ? `${area} m²` : "—"} />
            <Row label="Volume" value={volume !== null ? `${volume} m³` : "—"} />
            <Row label="Perimeter" value={perimeter > 0 ? `${perimeter} m` : "—"} />
            <Row
              label="Openings"
              value={`${content.openings.doors} door${
                content.openings.doors === 1 ? "" : "s"
              }, ${content.openings.windows} window${
                content.openings.windows === 1 ? "" : "s"
              }`}
            />
            <Row label="Natural light" value={light.label} />
            <Row
              label="Constraints"
              value={
                content.constraints.length === 0
                  ? "none selected"
                  : content.constraints
                      .map((id) => getStructuralConstraint(id).label)
                      .join(", ")
              }
            />
            {content.existingFurniture ? (
              <Row label="Keeping" value={content.existingFurniture} />
            ) : null}
          </dl>
        </section>

        <section className="border-border-subtle bg-surface flex flex-col gap-3 rounded-xl border p-4">
          <h3 className="text-sm font-semibold tracking-wide uppercase">Style</h3>
          <dl className="flex flex-col gap-2 text-sm">
            <Row label="Style" value={style.label} />
            <Row label="Budget" value={budget.label} />
            <Row
              label="Furniture"
              value={`${furnitureCount} item${furnitureCount === 1 ? "" : "s"}`}
            />
            {content.style.colorPreferences ? (
              <Row label="Colours" value={content.style.colorPreferences} />
            ) : null}
            {content.style.preferredFurniture ? (
              <Row label="Wanted" value={content.style.preferredFurniture} />
            ) : null}
            {content.style.additionalInstructions ? (
              <Row label="Notes" value={content.style.additionalInstructions} />
            ) : null}
          </dl>

          <div className="flex flex-wrap gap-1.5 pt-1" aria-hidden="true">
            {style.palette.map((swatch) => (
              <span
                key={swatch.hex}
                title={`${swatch.name} ${swatch.hex}`}
                className="border-border-subtle size-5 rounded border"
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>
        </section>
      </div>

      {/* --- Preliminary checks -------------------------------------------- */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold tracking-wide uppercase">
            Preliminary spatial checks
          </h3>
          <p className="text-muted-foreground text-xs">
            Automated sanity checks on the numbers you entered. They are guidance only and
            are <strong>not</strong> a certified architectural blueprint or a substitute for
            an architect.
          </p>
        </div>

        {notes.length === 0 ? (
          <div className="border-success/40 bg-success/5 flex items-start gap-3 rounded-lg border p-4">
            <CheckCircle2 aria-hidden="true" className="text-success mt-0.5 size-4 shrink-0" />
            <p className="text-success text-sm">
              No problems found with these numbers. The room has a workable area, openings
              for light and ventilation, and a furniture list that leaves circulation space.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {notes.map((note) => {
              const Icon = SEVERITY_ICONS[note.severity];

              return (
                <li
                  key={note.id}
                  className={cn("flex items-start gap-3 rounded-lg border p-3", SEVERITY_STYLES[note.severity])}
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

        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <ShieldQuestion aria-hidden="true" className="size-3.5" />
          {notes.length} note{notes.length === 1 ? "" : "s"} generated from your inputs.
        </p>
      </section>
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
