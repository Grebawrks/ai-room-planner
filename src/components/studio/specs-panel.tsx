"use client";

import { ChevronDown, Ruler } from "lucide-react";
import { useId, useState } from "react";

import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { BUDGET_TIERS, NATURAL_LIGHT_LEVELS, STRUCTURAL_CONSTRAINTS } from "@/data/roomCatalog";
import {
  calculateFloorArea,
  calculateVolume,
} from "@/lib/architecture/validation";
import { cn } from "@/lib/utils";
import type {
  BudgetTier,
  NaturalLightLevel,
  RoomProjectContent,
  StructuralConstraintId,
} from "@/types/architecture";

interface SpecsPanelProps {
  content: RoomProjectContent;
  onChange: (patch: Partial<RoomProjectContent>) => void;
  disabled?: boolean;
}

/** Parse a numeric input, falling back to the previous value on garbage. */
function parseNumber(raw: string, fallback: number): number {
  const parsed = Number(raw.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Collapsible architectural specifications.
 *
 * Collapsed by default so the inspector stays short; everything the prompt needs
 * is behind one click, and the live area/volume readout stays visible even when
 * collapsed.
 */
export function SpecsPanel({ content, onChange, disabled }: SpecsPanelProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const area = calculateFloorArea(content.dimensions);
  const volume = calculateVolume(content.dimensions);

  function toggleConstraint(id: StructuralConstraintId) {
    const has = content.constraints.includes(id);

    if (id === "none") {
      onChange({ constraints: has ? [] : ["none"] });
      return;
    }

    const withoutNone = content.constraints.filter((entry) => entry !== "none");
    const next = has ? withoutNone.filter((entry) => entry !== id) : [...withoutNone, id];

    onChange({ constraints: next });
  }

  return (
    <div className="border-border-subtle bg-surface rounded-xl border shadow-[0_1px_2px_rgb(24_23_21/0.04)]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="flex items-center gap-2">
          <Ruler aria-hidden="true" className="text-muted-foreground size-3.5" />
          <span className="text-[11px] font-semibold tracking-wide uppercase">
            Architectural specs
          </span>
        </span>

        <span className="flex items-center gap-2">
          <span className="text-muted-foreground font-technical text-[10px]">
            {area > 0 ? `${area} m²` : "—"}
            {volume !== null ? ` · ${volume} m³` : ""}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "text-muted-foreground size-3.5 transition-transform",
              open && "rotate-180",
            )}
          />
        </span>
      </button>

      {open ? (
        <div id={panelId} className="flex flex-col gap-3 border-t px-3 py-3">
          <div className="grid grid-cols-3 gap-2">
            <Field label="Width m" htmlFor="spec-width">
              <Input
                id="spec-width"
                type="number"
                step={0.1}
                min={1.2}
                max={30}
                disabled={disabled}
                value={content.dimensions.widthM}
                onChange={(event) =>
                  onChange({
                    dimensions: {
                      ...content.dimensions,
                      widthM: parseNumber(event.target.value, content.dimensions.widthM),
                    },
                  })
                }
                className="h-8 text-xs"
              />
            </Field>

            <Field label="Length m" htmlFor="spec-length">
              <Input
                id="spec-length"
                type="number"
                step={0.1}
                min={1.2}
                max={30}
                disabled={disabled}
                value={content.dimensions.lengthM}
                onChange={(event) =>
                  onChange({
                    dimensions: {
                      ...content.dimensions,
                      lengthM: parseNumber(event.target.value, content.dimensions.lengthM),
                    },
                  })
                }
                className="h-8 text-xs"
              />
            </Field>

            <Field label="Height m" htmlFor="spec-height">
              <Input
                id="spec-height"
                type="number"
                step={0.05}
                min={2}
                max={6}
                disabled={disabled}
                placeholder="opt."
                value={content.dimensions.ceilingHeightM ?? ""}
                onChange={(event) =>
                  onChange({
                    dimensions: {
                      ...content.dimensions,
                      ceilingHeightM:
                        event.target.value.trim() === ""
                          ? null
                          : parseNumber(event.target.value, 2.6),
                    },
                  })
                }
                className="h-8 text-xs"
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Field label="Doors" htmlFor="spec-doors">
              <Input
                id="spec-doors"
                type="number"
                min={0}
                max={10}
                step={1}
                disabled={disabled}
                value={content.openings.doors}
                onChange={(event) =>
                  onChange({
                    openings: {
                      ...content.openings,
                      doors: parseNumber(event.target.value, content.openings.doors),
                    },
                  })
                }
                className="h-8 text-xs"
              />
            </Field>

            <Field label="Windows" htmlFor="spec-windows">
              <Input
                id="spec-windows"
                type="number"
                min={0}
                max={20}
                step={1}
                disabled={disabled}
                value={content.openings.windows}
                onChange={(event) =>
                  onChange({
                    openings: {
                      ...content.openings,
                      windows: parseNumber(event.target.value, content.openings.windows),
                    },
                  })
                }
                className="h-8 text-xs"
              />
            </Field>

            <Field label="Daylight" htmlFor="spec-light">
              <Select
                id="spec-light"
                disabled={disabled}
                value={content.naturalLight}
                onChange={(event) =>
                  onChange({ naturalLight: event.target.value as NaturalLightLevel })
                }
                className="h-8 text-xs"
              >
                {NATURAL_LIGHT_LEVELS.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Budget tier" htmlFor="spec-budget">
            <Select
              id="spec-budget"
              disabled={disabled}
              value={content.style.budgetTier}
              onChange={(event) =>
                onChange({
                  style: { ...content.style, budgetTier: event.target.value as BudgetTier },
                })
              }
              className="h-8 text-xs"
            >
              {BUDGET_TIERS.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.label}
                </option>
              ))}
            </Select>
          </Field>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-muted-foreground mb-0.5 text-[10px] font-medium tracking-wide uppercase">
              Structural constraints
            </legend>

            <div className="grid grid-cols-2 gap-1">
              {STRUCTURAL_CONSTRAINTS.map((constraint) => {
                const checked = content.constraints.includes(constraint.id);

                return (
                  <label
                    key={constraint.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-1.5 rounded border px-1.5 py-1 text-[10px] transition-colors",
                      checked
                        ? "border-primary/40 bg-accent-soft text-foreground"
                        : "border-border-subtle text-muted-foreground hover:border-border-strong hover:bg-surface-muted",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleConstraint(constraint.id)}
                      className="accent-primary size-3 shrink-0"
                    />
                    <span className="truncate">{constraint.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <Field label="Existing furniture to keep" htmlFor="spec-existing">
            <Input
              id="spec-existing"
              disabled={disabled}
              value={content.existingFurniture}
              maxLength={500}
              placeholder="Oak sideboard, reading chair"
              onChange={(event) => onChange({ existingFurniture: event.target.value })}
              className="h-8 text-xs"
            />
          </Field>

          <Field label="Additional instructions" htmlFor="spec-notes">
            <Textarea
              id="spec-notes"
              disabled={disabled}
              value={content.style.additionalInstructions}
              maxLength={1000}
              placeholder="Two people and a cat. Used for reading, never for TV."
              onChange={(event) =>
                onChange({
                  style: {
                    ...content.style,
                    additionalInstructions: event.target.value,
                  },
                })
              }
              className="min-h-16 text-xs"
            />
          </Field>
        </div>
      ) : null}
    </div>
  );
}
