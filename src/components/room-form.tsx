"use client";

import { useActionState, useMemo, useState } from "react";

import { createRoomAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { catalogueByCategory, getRecommendedEntries } from "@/data/furniture-catalogue";
import { furnitureCategoryLabel } from "@/domain/furniture/types";
import { ROOM_TYPE_DEFINITIONS, getRoomTypeDefinition } from "@/domain/room/constants";
import type { RoomType } from "@/domain/room/types";
import { initialRoomFormState } from "@/lib/room-form-state";

const MAX_QUANTITY = 4;

/** Room creation form. Recommendations follow the selected room type. */
export function RoomForm() {
  const [state, formAction, isPending] = useActionState(
    createRoomAction,
    initialRoomFormState,
  );

  const [roomType, setRoomType] = useState<RoomType>("living-room");
  const [dimensions, setDimensions] = useState(() => {
    const definition = getRoomTypeDefinition("living-room");
    return {
      widthCm: definition.defaultWidthCm,
      lengthCm: definition.defaultLengthCm,
      heightCm: definition.defaultHeightCm,
    };
  });
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const next: Record<string, number> = {};
    for (const entry of getRecommendedEntries("living-room")) {
      next[entry.id] = 1;
    }
    return next;
  });

  const grouped = useMemo(
    () => ({
      recommended: new Set(getRecommendedEntries(roomType).map((entry) => entry.id)),
      byCategory: catalogueByCategory(),
    }),
    [roomType],
  );

  function handleRoomTypeChange(next: RoomType) {
    const definition = getRoomTypeDefinition(next);
    setRoomType(next);
    setDimensions({
      widthCm: definition.defaultWidthCm,
      lengthCm: definition.defaultLengthCm,
      heightCm: definition.defaultHeightCm,
    });

    const nextQuantities: Record<string, number> = {};
    for (const entry of getRecommendedEntries(next)) {
      nextQuantities[entry.id] = 1;
    }
    setQuantities(nextQuantities);
  }

  function setQuantity(id: string, value: number) {
    setQuantities((current) => ({ ...current, [id]: value }));
  }

  const fieldError = (name: string) => state.fieldErrors[name]?.[0];

  return (
    <form action={formAction} className="flex flex-col gap-8">
      {state.message ? (
        <p role="alert" className="bg-danger/10 text-danger rounded-lg px-4 py-3 text-sm">
          {state.message}
        </p>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
          1. Room
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Room name"
            htmlFor="name"
            error={fieldError("name")}
            hint="Used as the title of the saved plan."
          >
            <Input
              id="name"
              name="name"
              type="text"
              required
              maxLength={60}
              placeholder="Living room"
              defaultValue=""
              autoComplete="off"
            />
          </Field>

          <Field label="Room type" htmlFor="roomType" error={fieldError("roomType")}>
            <Select
              id="roomType"
              name="roomType"
              value={roomType}
              onChange={(event) => handleRoomTypeChange(event.target.value as RoomType)}
            >
              {ROOM_TYPE_DEFINITIONS.map((definition) => (
                <option key={definition.value} value={definition.value}>
                  {definition.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Width (cm)" htmlFor="widthCm" error={fieldError("widthCm")}>
            <Input
              id="widthCm"
              name="widthCm"
              type="number"
              min={150}
              max={1200}
              step={1}
              required
              value={dimensions.widthCm}
              onChange={(event) =>
                setDimensions((current) => ({
                  ...current,
                  widthCm: Number(event.target.value),
                }))
              }
            />
          </Field>

          <Field label="Length (cm)" htmlFor="lengthCm" error={fieldError("lengthCm")}>
            <Input
              id="lengthCm"
              name="lengthCm"
              type="number"
              min={150}
              max={1500}
              step={1}
              required
              value={dimensions.lengthCm}
              onChange={(event) =>
                setDimensions((current) => ({
                  ...current,
                  lengthCm: Number(event.target.value),
                }))
              }
            />
          </Field>

          <Field label="Height (cm)" htmlFor="heightCm" error={fieldError("heightCm")}>
            <Input
              id="heightCm"
              name="heightCm"
              type="number"
              min={200}
              max={400}
              step={1}
              required
              value={dimensions.heightCm}
              onChange={(event) =>
                setDimensions((current) => ({
                  ...current,
                  heightCm: Number(event.target.value),
                }))
              }
            />
          </Field>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
            2. Furniture
          </h2>
          <p className="text-muted-foreground text-sm">
            Items recommended for this room type are selected. Adjust the quantities, or
            add anything else you own.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {[...grouped.byCategory.entries()].map(([category, entries]) => (
            <fieldset
              key={category}
              className="border-border-subtle rounded-lg border p-4"
            >
              <legend className="text-muted-foreground px-1 text-xs font-semibold tracking-wide uppercase">
                {furnitureCategoryLabel(category)}
              </legend>

              <ul className="flex flex-col gap-2">
                {entries.map((entry) => {
                  const quantity = quantities[entry.id] ?? 0;
                  const isRecommended = grouped.recommended.has(entry.id);

                  return (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="flex min-w-0 flex-col">
                        <span className="flex items-center gap-1.5 font-medium">
                          {entry.name}
                          {isRecommended ? (
                            <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                              Suggested
                            </span>
                          ) : null}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {entry.note} &middot; {entry.widthCm}&times;{entry.depthCm} cm
                        </span>
                      </div>

                      <Input
                        aria-label={`Quantity of ${entry.name}`}
                        type="number"
                        name={`quantity:${entry.id}`}
                        min={0}
                        max={MAX_QUANTITY}
                        step={1}
                        value={quantity}
                        onChange={(event) =>
                          setQuantity(entry.id, Number(event.target.value) || 0)
                        }
                        className="h-9 w-16 shrink-0 text-center"
                      />
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Generating plan\u2026" : "Generate floor plan"}
        </Button>
        <p className="text-muted-foreground text-xs">
          The plan is generated instantly from your dimensions and clearances.
        </p>
      </div>
    </form>
  );
}
