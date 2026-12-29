"use client";

import { INTERIOR_STYLES } from "@/data/interiorStyles";
import { cn } from "@/lib/utils";
import type { StyleId } from "@/types/architecture";

interface StyleGridProps {
  value: StyleId;
  onChange: (styleId: StyleId) => void;
  disabled?: boolean;
}

/**
 * Seven style cards, each led by a real photograph.
 *
 * Phase 5B replaced the dot-only cards with `aspect-[4/3]` photo thumbnails: a
 * palette row can say "warm neutrals" but only a photograph shows what the style
 * actually looks like in a room, which is the decision the user is making.
 *
 * The whole card is the radio target. The palette dots stay decorative and
 * `aria-hidden`, since the swatch names are not needed to pick a style; the
 * accessible name comes from the visible label.
 */
export function StyleGrid({ value, onChange, disabled }: StyleGridProps) {
  return (
    <div role="radiogroup" aria-label="Interior style" className="grid grid-cols-2 gap-1.5">
      {INTERIOR_STYLES.map((style) => {
        const selected = value === style.id;

        return (
          <button
            key={style.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(style.id)}
            title={style.summary}
            className={cn(
              "group flex flex-col overflow-hidden rounded-lg border text-left transition-all",
              selected
                ? "border-primary/60 ring-primary/25 ring-1"
                : "border-border-subtle hover:border-border-strong hover:shadow-[0_2px_10px_-4px_rgb(24_23_21/0.2)]",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            {/* Warm stone behind the photo: a failed load stays a calm tile. */}
            <span className="bg-surface-muted relative block aspect-[4/3] w-full overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- local static photo */}
              <img
                src={style.previewSrc}
                alt=""
                loading="lazy"
                aria-hidden="true"
                className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              {selected ? (
                <span className="bg-primary/90 absolute top-1.5 right-1.5 size-1.5 rounded-full ring-2 ring-white" />
              ) : null}
            </span>

            <span className="flex flex-col gap-1 px-2 py-1.5">
              <span
                className={cn(
                  "text-[11px] leading-none font-medium",
                  selected && "text-primary",
                )}
              >
                {style.label}
              </span>

              <span className="flex gap-1" aria-hidden="true">
                {style.palette.slice(0, 4).map((swatch) => (
                  <span
                    key={swatch.hex}
                    title={`${swatch.name} ${swatch.hex}`}
                    className="border-border-subtle size-2.5 rounded-full border"
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
