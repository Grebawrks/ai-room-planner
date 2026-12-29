"use client";

import { Check, Palette } from "lucide-react";

import { Field, Input, Textarea } from "@/components/ui/field";
import { INTERIOR_STYLES } from "@/data/interiorStyles";
import { BUDGET_TIERS } from "@/data/roomCatalog";
import { cn } from "@/lib/utils";
import type { BudgetTier, RoomProjectContent, StyleId } from "@/types/architecture";

interface StyleStepProps {
  content: RoomProjectContent;
  onChange: (patch: Partial<RoomProjectContent>) => void;
  errors: Record<string, string[]>;
}

/** Step 3: interior style, palette, materials, budget and free-text preferences. */
export function StyleStep({ content, onChange, errors }: StyleStepProps) {
  const { style } = content;

  function patchStyle(patch: Partial<RoomProjectContent["style"]>) {
    onChange({ style: { ...style, ...patch } });
  }

  const errorFor = (path: string) => errors[path]?.[0];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">Style and materials</h2>
        <p className="text-muted-foreground text-sm">
          Pick the direction that fits how you want the room to feel. Every style carries its
          own palette, materials and lighting, which are sent to the AI in Phase 4.
        </p>
      </header>

      {/* --- Style cards --------------------------------------------------- */}
      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold tracking-wide uppercase">
          Interior style
        </legend>

        <div className="grid gap-3 sm:grid-cols-2">
          {INTERIOR_STYLES.map((option) => {
            const selected = style.styleId === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => patchStyle({ styleId: option.id as StyleId })}
                aria-pressed={selected}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border p-4 text-left transition-colors",
                  selected
                    ? "border-primary bg-primary/5"
                    : "border-border-subtle bg-surface hover:bg-surface-muted",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold">{option.label}</span>
                    <span className="text-muted-foreground text-xs">{option.summary}</span>
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full border",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border-subtle",
                    )}
                  >
                    {selected ? <Check className="size-3" /> : null}
                  </span>
                </div>

                {/* Palette swatches, with the name in the tooltip. */}
                <div className="flex gap-1.5" aria-hidden="true">
                  {option.palette.map((swatch) => (
                    <span
                      key={swatch.hex}
                      title={`${swatch.name} ${swatch.hex}`}
                      className="border-border-subtle size-6 rounded-md border"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>

                <dl className="flex flex-col gap-1 text-xs">
                  <div className="flex gap-1">
                    <dt className="text-muted-foreground shrink-0">Materials:</dt>
                    <dd className="truncate">{option.signatureMaterials.join(", ")}</dd>
                  </div>
                  <div className="flex gap-1">
                    <dt className="text-muted-foreground shrink-0">Lighting:</dt>
                    <dd className="line-clamp-2">{option.lighting}</dd>
                  </div>
                </dl>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* --- Budget -------------------------------------------------------- */}
      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold tracking-wide uppercase">
          Budget tier
        </legend>

        <div className="grid gap-2 sm:grid-cols-3">
          {BUDGET_TIERS.map((tier) => {
            const selected = style.budgetTier === tier.id;

            return (
              <label
                key={tier.id}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-lg border p-3 transition-colors",
                  selected
                    ? "border-primary bg-primary/5"
                    : "border-border-subtle bg-surface hover:bg-surface-muted",
                )}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="budgetTier"
                    value={tier.id}
                    checked={selected}
                    onChange={() => patchStyle({ budgetTier: tier.id as BudgetTier })}
                    className="accent-primary size-4"
                  />
                  <span className="text-sm font-medium">{tier.label}</span>
                </span>
                <span className="text-muted-foreground text-xs">{tier.description}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* --- Free text ----------------------------------------------------- */}
      <div className="flex flex-col gap-4">
        <Field
          label="Preferred furniture"
          htmlFor="preferredFurniture"
          error={errorFor("style.preferredFurniture")}
          hint="Separate with commas. These pieces are placed by the layout and named in the AI prompt."
        >
          <Input
            id="preferredFurniture"
            value={style.preferredFurniture}
            maxLength={500}
            placeholder="Three-seat sofa, round coffee table, floor lamp, bookshelf"
            onChange={(event) => patchStyle({ preferredFurniture: event.target.value })}
          />
        </Field>

        <Field
          label="Colour preferences"
          htmlFor="colorPreferences"
          error={errorFor("style.colorPreferences")}
          hint="Colours you want, or colours to avoid."
        >
          <Input
            id="colorPreferences"
            value={style.colorPreferences}
            maxLength={300}
            placeholder="Warm off-white walls, muted sage accents, no yellow"
            onChange={(event) => patchStyle({ colorPreferences: event.target.value })}
          />
        </Field>

        <Field
          label="Additional instructions"
          htmlFor="additionalInstructions"
          error={errorFor("style.additionalInstructions")}
          hint="Anything else that should shape the result."
        >
          <Textarea
            id="additionalInstructions"
            value={style.additionalInstructions}
            maxLength={1000}
            placeholder="Two people and a cat live here. The room is used for reading and hosting, never for TV."
            onChange={(event) => patchStyle({ additionalInstructions: event.target.value })}
          />
        </Field>
      </div>

      {/* Compact confirmation of what the selected style means. */}
      <aside className="border-border-subtle bg-surface-muted/50 flex gap-3 rounded-lg border p-4">
        <Palette aria-hidden="true" className="text-muted-foreground mt-0.5 size-4 shrink-0" />
        <p className="text-muted-foreground text-xs">
          <span className="text-foreground font-medium">
            {INTERIOR_STYLES.find((option) => option.id === style.styleId)?.label}:
          </span>{" "}
          {INTERIOR_STYLES.find((option) => option.id === style.styleId)?.description}
        </p>
      </aside>
    </div>
  );
}
