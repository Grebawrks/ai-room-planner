"use client";

import { AlertTriangle, CheckCircle2, Info } from "lucide-react";

import { getInteriorStyle } from "@/data/interiorStyles";
import { runSpatialChecks } from "@/lib/architecture/validation";
import { cn } from "@/lib/utils";
import type { RoomProjectContent, SpatialNote } from "@/types/architecture";
import type { GeneratedRender } from "@/types/studio";

const SEVERITY_STYLES: Record<SpatialNote["severity"], string> = {
  error: "border-danger/40 bg-danger/10 text-danger",
  warning: "border-warning/40 bg-warning/10 text-warning",
  info: "border-border-subtle bg-surface-raised text-muted-foreground",
};

const SEVERITY_ICONS = {
  error: AlertTriangle,
  warning: AlertTriangle,
  info: Info,
} as const;

interface RenderBreakdownProps {
  render: GeneratedRender;
  content: RoomProjectContent;
}

/**
 * The "why this render looks like this" panel.
 *
 * Style materials and palette come from the same metadata the prompt was built
 * from, so the explanation cannot drift from what the model was told. Spatial
 * checks are recomputed locally rather than taken from the server.
 */
export function RenderBreakdown({ render, content }: RenderBreakdownProps) {
  const style = getInteriorStyle(render.styleId as Parameters<typeof getInteriorStyle>[0]);
  const notes = runSpatialChecks(content);

  return (
    <div className="flex flex-col gap-4">
      {/* Palette */}
      <section className="flex flex-col gap-2">
        <h3 className="text-muted-foreground font-mono text-[10px] tracking-[0.14em] uppercase">
          Palette
        </h3>
        <ul className="flex flex-wrap gap-1.5">
          {style.palette.map((swatch) => (
            <li key={swatch.hex} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="border-border-subtle size-5 rounded border"
                style={{ backgroundColor: swatch.hex }}
              />
              <span className="text-muted-foreground font-technical text-[10px]">
                {swatch.hex}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Materials */}
      <section className="flex flex-col gap-1.5">
        <h3 className="text-muted-foreground font-mono text-[10px] tracking-[0.14em] uppercase">
          Signature materials
        </h3>
        <p className="text-xs leading-relaxed">{style.signatureMaterials.join(" · ")}</p>
        <p className="text-muted-foreground text-[11px] leading-relaxed">
          <span className="text-foreground font-medium">Lighting:</span> {style.lighting}
        </p>
      </section>

      {/* AI notes */}
      {render.notes.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-muted-foreground font-mono text-[10px] tracking-[0.14em] uppercase">
            Design notes
          </h3>
          <p className="text-muted-foreground text-[11px] leading-relaxed">{render.notes}</p>
        </section>
      ) : null}

      {/* Spatial checks */}
      <section className="flex flex-col gap-2">
        <h3 className="text-muted-foreground font-mono text-[10px] tracking-[0.14em] uppercase">
          Spatial checks
        </h3>

        {notes.length === 0 ? (
          <p className="text-success flex items-center gap-1.5 text-[11px]">
            <CheckCircle2 aria-hidden="true" className="size-3.5" />
            No issues found with these dimensions.
          </p>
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
      </section>

      {/* Technical footer */}
      <p className="text-muted-foreground/70 border-border-subtle border-t pt-2 font-mono text-[10px]">
        {render.model} · {render.mode} · {render.intensity}
        {render.structureLock ? " · structure locked" : ""}
      </p>
    </div>
  );
}
