import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROOM_TYPE_DEFINITIONS } from "@/domain/room/constants";
import { WALL_CLEARANCE_CM, ITEM_GAP_CM } from "@/domain/layout/engine";

export const metadata: Metadata = {
  title: "Overview",
};

const STEPS = [
  {
    title: "Describe the room",
    body: "Enter the wall lengths and ceiling height. Every measurement uses whole centimetres.",
  },
  {
    title: "Choose your furniture",
    body: "Start from the suggested set for the room type, then adjust quantities to match what you own.",
  },
  {
    title: "Get a validated plan",
    body: "The engine packs items along the walls and checks every placement against real clearances.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-5 py-14">
      <section className="flex flex-col gap-6">
        <span className="border-border-subtle bg-surface text-muted-foreground w-fit rounded-full border px-3 py-1 text-xs font-medium">
          Deterministic layout engine &middot; no API key required
        </span>

        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Plan a room that actually fits your furniture.
        </h1>

        <p className="text-muted-foreground max-w-2xl text-lg text-pretty">
          AI Room Planner turns a room size and a furniture list into a top-down floor
          plan, then validates it against the clearances real rooms need &mdash; wall
          gaps, item spacing and floor coverage.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/rooms/new" size="md">
            Plan a room
          </ButtonLink>
          <ButtonLink href="/rooms" variant="secondary" size="md">
            View saved rooms
          </ButtonLink>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <Card key={step.title}>
            <CardHeader>
              <span className="text-primary text-xs font-semibold">STEP {index + 1}</span>
              <CardTitle>{step.title}</CardTitle>
            </CardHeader>
            <CardContent className="pt-3">
              <CardDescription>{step.body}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">Room types supported</h2>
          <p className="text-muted-foreground text-sm">
            Each type starts from realistic default dimensions and a furniture set that
            suits how the room is used.
          </p>

          <ul className="grid gap-2 sm:grid-cols-2">
            {ROOM_TYPE_DEFINITIONS.map((definition) => (
              <li
                key={definition.value}
                className="border-border-subtle bg-surface rounded-lg border p-3"
              >
                <p className="text-sm font-medium">{definition.label}</p>
                <p className="text-muted-foreground text-xs">{definition.description}</p>
              </li>
            ))}
          </ul>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Planning rules</CardTitle>
            <CardDescription>
              These are the constraints every generated plan must satisfy.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Minimum gap to a wall</dt>
                <dd className="font-medium">{WALL_CLEARANCE_CM} cm</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Minimum gap between items</dt>
                <dd className="font-medium">{ITEM_GAP_CM} cm</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Comfortable floor coverage</dt>
                <dd className="font-medium">&le; 60%</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">Measurements</dt>
                <dd className="font-medium">whole centimetres</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
