"use client";

import { Boxes, Layers, Sparkles, Wand2 } from "lucide-react";

import { REDESIGN_MODES } from "@/data/studioModes";
import { cn } from "@/lib/utils";
import type { RedesignMode } from "@/types/studio";

const MODE_ICONS: Record<string, typeof Wand2> = {
  "full-redesign": Wand2,
  "virtual-staging": Boxes,
  "materials-paint": Layers,
  declutter: Sparkles,
};

interface ModeSelectorProps {
  value: RedesignMode;
  onChange: (mode: RedesignMode) => void;
  disabled?: boolean;
}

/**
 * The four redesign modes, as a compact 2x2 grid of radio cards.
 *
 * The active card gets a bronze left rule and a warm stone fill: on paper, a
 * tinted fill alone is too quiet to read as "selected" at this size.
 */
export function ModeSelector({ value, onChange, disabled }: ModeSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Redesign mode" className="grid grid-cols-2 gap-1.5">
      {REDESIGN_MODES.map((mode) => {
        const Icon = MODE_ICONS[mode.id] ?? Wand2;
        const selected = value === mode.id;

        return (
          <button
            key={mode.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(mode.id)}
            title={mode.description}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
              selected
                ? "border-primary/40 bg-accent-soft text-foreground"
                : "border-border-subtle bg-surface text-muted-foreground hover:border-border-strong hover:bg-surface-muted",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn("size-3.5 shrink-0", selected ? "text-primary" : "")}
            />
            <span className="truncate text-[11px] font-medium">{mode.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
