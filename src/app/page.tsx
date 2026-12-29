import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { INTERIOR_STYLES } from "@/data/interiorStyles";
import { ROOM_TYPES } from "@/data/roomCatalog";
import { DESIGNER_STEPS } from "@/types/architecture";

export const metadata: Metadata = {
  title: "Overview",
};

/** What each designer step asks for, in the same order as the wizard. */
const STEP_DETAILS: Record<string, string> = {
  photo:
    "Optionally add a photo of the real room. It is resized in the browser and never leaves your machine unless you save to the cloud.",
  parameters:
    "Enter width, length and ceiling height in metres. You get live floor area and volume, plus doors, windows, daylight and structural constraints.",
  style:
    "Pick one of seven interior styles with its own palette, materials and lighting, then set the budget tier and any preferences.",
  review:
    "Read a summary of everything and the preliminary spatial checks. These are guidance, not a certified architectural blueprint.",
  save: "Store the configuration as a project. The AI rendering arrives in Phase 4 and is clearly marked as not connected yet.",
};

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-5 py-14">
      <section className="flex flex-col gap-6">
        <span className="border-border-subtle bg-surface text-muted-foreground w-fit rounded-full border px-3 py-1 text-xs font-medium">
          Guided designer &middot; architectural sanity checks
        </span>

        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Describe a room once, and get a plan you can act on.
        </h1>

        <p className="text-muted-foreground max-w-2xl text-lg text-pretty">
          AI Room Planner walks you through the real inputs an interior plan depends on
          &mdash; dimensions, openings, daylight, structural limits and style &mdash; then
          validates the numbers before you commit to anything.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/designer" size="md">
            Open the designer
          </ButtonLink>
          <ButtonLink href="/projects" variant="secondary" size="md">
            View my projects
          </ButtonLink>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {DESIGNER_STEPS.map((step, index) => (
          <Card key={step.id}>
            <CardHeader>
              <span className="text-primary text-xs font-semibold">
                STEP {index + 1} &middot; {step.title.toUpperCase()}
              </span>
              <CardTitle>{step.description}</CardTitle>
            </CardHeader>
            <CardContent className="pt-3">
              <CardDescription>{STEP_DETAILS[step.id]}</CardDescription>
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader>
            <span className="text-primary text-xs font-semibold">PHASE 4</span>
            <CardTitle>AI visualisation</CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            <CardDescription>
              The structured prompt is already generated from your inputs. Image generation
              is not connected yet, and no placeholder image is faked in its place.
            </CardDescription>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">Room types supported</h2>
          <p className="text-muted-foreground text-sm">
            Each type carries its own minimum comfortable floor area, which the preliminary
            checks use to warn you when a room is too small for its purpose.
          </p>

          <ul className="grid gap-2 sm:grid-cols-2">
            {ROOM_TYPES.map((type) => (
              <li
                key={type.id}
                className="border-border-subtle bg-surface rounded-lg border p-3"
              >
                <p className="text-sm font-medium">{type.label}</p>
                <p className="text-muted-foreground text-xs">{type.description}</p>
              </li>
            ))}
          </ul>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Interior styles</CardTitle>
            <CardDescription>
              Every style ships with a palette, signature materials and a lighting recipe
              that feed straight into the AI prompt.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {INTERIOR_STYLES.map((style) => (
                <li key={style.id} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium">{style.label}</span>
                    <span className="text-muted-foreground text-xs">{style.summary}</span>
                  </div>
                  <div className="flex gap-1" aria-hidden="true">
                    {style.palette.slice(0, 5).map((swatch) => (
                      <span
                        key={swatch.hex}
                        title={`${swatch.name} ${swatch.hex}`}
                        className="border-border-subtle size-4 rounded border"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
