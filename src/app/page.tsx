import {
  ArrowRight,
  Boxes,
  Layers,
  LockKeyhole,
  Ruler,
  Sparkles,
  Wand2,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import { ButtonLink } from "@/components/ui/button";
import { INTERIOR_STYLES } from "@/data/interiorStyles";
import { HERO_AFTER, HERO_BEFORE } from "@/data/sampleRooms";
import { REDESIGN_MODES, STRUCTURE_LOCK_DESCRIPTION } from "@/data/studioModes";

export const metadata: Metadata = {
  title: "AI Room Planner — architectural interior studio",
  description:
    "Redesign a real room without changing its architecture. Structure-locked AI rendering with seven interior styles and real spatial checks.",
};

const MODE_ICONS: Record<string, typeof Wand2> = {
  "full-redesign": Wand2,
  "virtual-staging": Boxes,
  "materials-paint": Layers,
  declutter: Sparkles,
};

const ARCHITECTURE_POINTS = [
  {
    icon: Ruler,
    title: "Real dimensions",
    body: "Width, length and ceiling height in metres, with live floor area and volume. Nothing is guessed from the photo.",
  },
  {
    icon: LockKeyhole,
    title: "Structure Lock",
    body: STRUCTURE_LOCK_DESCRIPTION,
  },
  {
    icon: Sparkles,
    title: "Spatial checks",
    body: "Openings, daylight, ceiling height and furniture density are validated before you spend a render.",
  },
];

export default function HomePage() {
  return (
    <main className="flex flex-col">
      {/* --- Hero ---------------------------------------------------------- */}
      <section className="studio-vignette border-border-subtle border-b">
        <div className="mx-auto grid w-full max-w-[1600px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:py-20">
          <div className="flex flex-col gap-6">
            <span className="border-border-subtle bg-surface text-muted-foreground w-fit rounded-full border px-3 py-1 font-mono text-[10px] tracking-[0.16em] uppercase">
              Structure-locked AI redesign
            </span>

            <h1 className="font-editorial text-4xl leading-[1.05] font-semibold sm:text-5xl lg:text-6xl">
              Redesign the room.
              <br />
              <span className="text-primary">Keep the architecture.</span>
            </h1>

            <p className="text-muted-foreground max-w-lg text-sm leading-relaxed sm:text-base">
              Most AI interiors invent new windows and warp the perspective. This one is
              built the other way round: you enter the real measurements, lock the structure,
              and only the interior changes.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <ButtonLink href="/designer" size="lg">
                Open AI Studio
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
              <ButtonLink href="/projects" variant="secondary" size="lg">
                My Projects
              </ButtonLink>
            </div>

            <dl className="border-border-subtle mt-2 grid max-w-md grid-cols-3 gap-4 border-t pt-5">
              <div>
                <dt className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                  Modes
                </dt>
                <dd className="font-technical text-lg font-semibold">04</dd>
              </div>
              <div>
                <dt className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                  Styles
                </dt>
                <dd className="font-technical text-lg font-semibold">07</dd>
              </div>
              <div>
                <dt className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                  Structure
                </dt>
                <dd className="font-technical text-lg font-semibold">Locked</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-2">
            <BeforeAfterSlider
              beforeSrc={HERO_BEFORE}
              afterSrc={HERO_AFTER}
              beforeAlt="Living room before redesign"
              afterAlt="Living room after Scandinavian redesign"
              className="shadow-[0_24px_80px_-24px_rgb(0_0_0/0.9)]"
            />
            <p className="text-muted-foreground text-center font-mono text-[10px] tracking-wide">
              Drag the handle &middot; arrow keys work too
            </p>
          </div>
        </div>
      </section>

      {/* --- Modes --------------------------------------------------------- */}
      <section className="border-border-subtle border-b">
        <div className="mx-auto w-full max-w-[1600px] px-4 py-14 sm:px-6">
          <div className="mb-8 flex flex-col gap-2">
            <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
              Four ways to work
            </p>
            <h2 className="font-editorial text-2xl font-semibold sm:text-3xl">
              Pick the job, not just a style
            </h2>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {REDESIGN_MODES.map((mode) => {
              const Icon = MODE_ICONS[mode.id] ?? Wand2;

              return (
                <li key={mode.id}>
                  <Link
                    href="/designer"
                    className="border-border-subtle bg-surface hover:border-primary/40 hover:bg-surface-raised group flex h-full flex-col gap-3 rounded-xl border p-5 transition-colors"
                  >
                    <span className="border-border-subtle bg-background text-primary grid size-9 place-items-center rounded-lg border">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold">{mode.label}</span>
                      <span className="text-muted-foreground text-xs leading-relaxed">
                        {mode.description}
                      </span>
                    </div>
                    <span className="text-muted-foreground group-hover:text-primary mt-auto flex items-center gap-1 font-mono text-[10px] tracking-wide uppercase transition-colors">
                      Try it
                      <ArrowRight aria-hidden="true" className="size-3" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* --- Styles -------------------------------------------------------- */}
      <section className="border-border-subtle border-b">
        <div className="mx-auto w-full max-w-[1600px] px-4 py-14 sm:px-6">
          <div className="mb-8 flex flex-col gap-2">
            <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
              Seven directions
            </p>
            <h2 className="font-editorial text-2xl font-semibold sm:text-3xl">
              A style with real materials, not a mood word
            </h2>
            <p className="text-muted-foreground max-w-2xl text-sm">
              Each style carries its own palette, signature materials and lighting recipe.
              Pick one and the Studio opens with it selected.
            </p>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {INTERIOR_STYLES.map((style) => (
              <li key={style.id}>
                <Link
                  href={`/designer?style=${style.id}`}
                  className="border-border-subtle bg-surface hover:border-primary/40 hover:bg-surface-raised group flex h-full flex-col gap-3 rounded-xl border p-4 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold">{style.label}</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="text-muted-foreground group-hover:text-primary mt-0.5 size-3.5 shrink-0 transition-colors"
                    />
                  </div>

                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {style.summary}
                  </p>

                  <div className="flex gap-1" aria-hidden="true">
                    {style.palette.map((swatch) => (
                      <span
                        key={swatch.hex}
                        title={`${swatch.name} ${swatch.hex}`}
                        className="border-border-subtle size-5 rounded border"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>

                  <p className="text-muted-foreground mt-auto font-mono text-[10px] leading-relaxed">
                    {style.signatureMaterials.slice(0, 3).join(" · ")}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* --- Architecture-first -------------------------------------------- */}
      <section>
        <div className="mx-auto w-full max-w-[1600px] px-4 py-14 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div className="flex flex-col gap-4">
              <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
                Architecture first
              </p>
              <h2 className="font-editorial text-2xl font-semibold sm:text-3xl">
                The room is the constraint, not the suggestion
              </h2>
              <p className="text-muted-foreground max-w-lg text-sm leading-relaxed">
                A render is only useful if it fits the room you actually have. Every
                generation is built from your measurements, and the structure lock keeps
                walls, openings, ceiling and camera angle exactly where they are.
              </p>
              <ButtonLink href="/designer" variant="secondary" size="md" className="w-fit">
                Open the Studio
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>

            <ul className="grid gap-3">
              {ARCHITECTURE_POINTS.map((point) => (
                <li
                  key={point.title}
                  className="border-border-subtle bg-surface flex gap-3 rounded-xl border p-4"
                >
                  <span className="border-border-subtle bg-background text-primary grid size-8 shrink-0 place-items-center rounded-lg border">
                    <point.icon aria-hidden="true" className="size-4" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{point.title}</span>
                    <span className="text-muted-foreground text-xs leading-relaxed">
                      {point.body}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
