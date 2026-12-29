"use client";

import { Ruler, Sun } from "lucide-react";

import { NumberField } from "@/components/designer/number-field";
import { Field, Input, Select } from "@/components/ui/field";
import { NATURAL_LIGHT_LEVELS, ROOM_TYPES, STRUCTURAL_CONSTRAINTS } from "@/data/roomCatalog";
import {
  calculateFloorArea,
  calculatePerimeter,
  calculateVolume,
  MAX_CEILING_HEIGHT_M,
  MAX_DOORS,
  MAX_DIMENSION_HINT,
  MAX_ROOM_DIMENSION_M,
  MAX_WINDOWS,
  MIN_CEILING_HEIGHT_M,
  MIN_ROOM_DIMENSION_M,
} from "@/lib/architecture/validation";
import { cn } from "@/lib/utils";
import type {
  NaturalLightLevel,
  RoomProjectContent,
  RoomTypeId,
  StructuralConstraintId,
} from "@/types/architecture";

interface ParametersStepProps {
  content: RoomProjectContent;
  onChange: (patch: Partial<RoomProjectContent>) => void;
  /** Field path -> messages, from the wizard's validation pass. */
  errors: Record<string, string[]>;
}

/** Step 2: room type, dimensions, structure and openings. */
export function ParametersStep({ content, onChange, errors }: ParametersStepProps) {
  const area = calculateFloorArea(content.dimensions);
  const volume = calculateVolume(content.dimensions);
  const perimeter = calculatePerimeter(content.dimensions);

  const errorFor = (path: string) => errors[path]?.[0];

  function toggleConstraint(id: StructuralConstraintId) {
    const has = content.constraints.includes(id);

    // "None" is exclusive: picking it clears the rest, and picking any other
    // constraint removes "None".
    if (id === "none") {
      onChange({ constraints: has ? [] : ["none"] });
      return;
    }

    const withoutNone = content.constraints.filter((entry) => entry !== "none");
    const next = has
      ? withoutNone.filter((entry) => entry !== id)
      : [...withoutNone, id];

    onChange({ constraints: next });
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">Room and architecture</h2>
        <p className="text-muted-foreground text-sm">
          Measure the actual room. Width and length are what the plan is built from, so a
          tape measure beats an estimate.
        </p>
      </header>

      {/* --- Identity ------------------------------------------------------ */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Room type" htmlFor="roomType" error={errorFor("roomType")}>
          <Select
            id="roomType"
            value={content.roomType}
            onChange={(event) =>
              onChange({ roomType: event.target.value as RoomTypeId })
            }
          >
            {ROOM_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Existing furniture to keep"
          htmlFor="existingFurniture"
          error={errorFor("existingFurniture")}
          hint="Separate with commas. Leave empty if nothing must stay."
        >
          <Input
            id="existingFurniture"
            value={content.existingFurniture}
            maxLength={500}
            placeholder="Oak sideboard, reading chair"
            onChange={(event) => onChange({ existingFurniture: event.target.value })}
          />
        </Field>
      </div>

      {/* --- Dimensions ---------------------------------------------------- */}
      <section className="flex flex-col gap-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
          <Ruler aria-hidden="true" className="text-muted-foreground size-4" />
          Dimensions
        </h3>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Width (m)" htmlFor="widthM" error={errorFor("dimensions.widthM")}>
            <NumberField
              id="widthM"
              value={content.dimensions.widthM}
              min={MIN_ROOM_DIMENSION_M}
              max={MAX_ROOM_DIMENSION_M}
              step={0.1}
              onChange={(widthM) =>
                onChange({ dimensions: { ...content.dimensions, widthM } })
              }
            />
          </Field>

          <Field label="Length (m)" htmlFor="lengthM" error={errorFor("dimensions.lengthM")}>
            <NumberField
              id="lengthM"
              value={content.dimensions.lengthM}
              min={MIN_ROOM_DIMENSION_M}
              max={MAX_ROOM_DIMENSION_M}
              step={0.1}
              onChange={(lengthM) =>
                onChange({ dimensions: { ...content.dimensions, lengthM } })
              }
            />
          </Field>

          <Field
            label="Ceiling height (m)"
            htmlFor="ceilingHeightM"
            error={errorFor("dimensions.ceilingHeightM")}
            hint="Optional. Needed to calculate volume."
          >
            <NumberField
              id="ceilingHeightM"
              value={content.dimensions.ceilingHeightM}
              min={MIN_CEILING_HEIGHT_M}
              max={MAX_CEILING_HEIGHT_M}
              step={0.05}
              allowEmpty
              placeholder="e.g. 2.6"
              onChange={(ceilingHeightM) =>
                onChange({
                  dimensions: {
                    ...content.dimensions,
                    ceilingHeightM: ceilingHeightM === 0 ? null : ceilingHeightM,
                  },
                })
              }
            />
          </Field>
        </div>

        {/* Live derived figures. `aria-live` so screen readers hear the change. */}
        <dl
          aria-live="polite"
          className="border-border-subtle bg-surface-muted/50 grid grid-cols-2 gap-4 rounded-lg border p-4 sm:grid-cols-4"
        >
          <div>
            <dt className="text-muted-foreground text-xs">Floor area</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {area > 0 ? `${area} m²` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Volume</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {volume !== null ? `${volume} m³` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Perimeter</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {perimeter > 0 ? `${perimeter} m` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Ceiling</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {content.dimensions.ceilingHeightM !== null
                ? `${content.dimensions.ceilingHeightM} m`
                : "not set"}
            </dd>
          </div>
        </dl>

        <p className="text-muted-foreground text-xs">{MAX_DIMENSION_HINT}</p>
      </section>

      {/* --- Openings and light -------------------------------------------- */}
      <section className="flex flex-col gap-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
          <Sun aria-hidden="true" className="text-muted-foreground size-4" />
          Openings and daylight
        </h3>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Doors" htmlFor="doors" error={errorFor("openings.doors")}>
            <NumberField
              id="doors"
              value={content.openings.doors}
              min={0}
              max={MAX_DOORS}
              step={1}
              onChange={(doors) => onChange({ openings: { ...content.openings, doors } })}
            />
          </Field>

          <Field label="Windows" htmlFor="windows" error={errorFor("openings.windows")}>
            <NumberField
              id="windows"
              value={content.openings.windows}
              min={0}
              max={MAX_WINDOWS}
              step={1}
              onChange={(windows) =>
                onChange({ openings: { ...content.openings, windows } })
              }
            />
          </Field>

          <Field
            label="Natural light"
            htmlFor="naturalLight"
            hint="How bright the room feels during the day."
          >
            <Select
              id="naturalLight"
              value={content.naturalLight}
              onChange={(event) =>
                onChange({ naturalLight: event.target.value as NaturalLightLevel })
              }
            >
              {NATURAL_LIGHT_LEVELS.map((level) => (
                <option key={level.id} value={level.id}>
                  {level.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </section>

      {/* --- Structural constraints ---------------------------------------- */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold tracking-wide uppercase">
          Structural constraints
        </legend>
        <p className="text-muted-foreground -mt-2 text-xs">
          Select everything that applies. These conditions are passed to the layout rules
          and to the AI prompt.
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          {STRUCTURAL_CONSTRAINTS.map((constraint) => {
            const checked = content.constraints.includes(constraint.id);

            return (
              <label
                key={constraint.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                  checked
                    ? "border-primary bg-primary/5"
                    : "border-border-subtle bg-surface hover:bg-surface-muted",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleConstraint(constraint.id)}
                  className="accent-primary mt-0.5 size-4 shrink-0"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{constraint.label}</span>
                  <span className="text-muted-foreground text-xs">
                    {constraint.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

    </div>
  );
}
