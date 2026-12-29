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
 * Seven style cards with palette dots.
 *
 * The whole card is the radio target; the palette is decorative and marked
 * `aria-hidden`, since the swatch names are not essential to choosing a style.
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
              "flex flex-col gap-1.5 rounded-lg border p-2 text-left transition-colors",
              selected
                ? "border-primary/50 bg-primary/10"
                : "border-border-subtle bg-surface hover:border-white/20 hover:bg-surface-raised",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <span className="text-[11px] font-medium">{style.label}</span>

            <span className="flex gap-1" aria-hidden="true">
              {style.palette.slice(0, 4).map((swatch) => (
                <span
                  key={swatch.hex}
                  title={`${swatch.name} ${swatch.hex}`}
                  className="border-border-subtle size-3.5 rounded-sm border"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
