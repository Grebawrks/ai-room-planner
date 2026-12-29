import {
  ArrowRight,
  ArrowUpRight,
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
import {
  HERO_AFTER,
  HERO_AFTER_ALT,
  HERO_BEFORE,
  HERO_BEFORE_ALT,
  SAMPLE_ROOMS,
} from "@/data/sampleRooms";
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
    title: "Spatial sanity checks",
    body: "Openings, daylight, ceiling height and furniture density are validated before you spend a render.",
  },
];

/**
 * Homepage as an editorial gallery.
 *
 * The page argues one thing — that the architecture is the constraint — so it is
 * built like an architecture magazine spread rather than a SaaS landing page: a
 * serif headline, a photographic hero, then catalogues of rooms, modes and
 * styles. Every visual is a real photograph; nothing is drawn.
 */
export default function HomePage() {
  return (
    <main className="flex flex-col">
      {/* ================= HERO ================= */}
      <section className="studio-vignette border-border-subtle relative overflow-hidden border-b">
        <div className="mx-auto grid w-full max-w-[1600px] items-center gap-14 px-5 py-16 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20 lg:py-24">
          <div className="flex flex-col gap-7">
            <span className="border-border-strong text-muted-foreground w-fit rounded-full border bg-white/60 px-3.5 py-1.5 font-mono text-[9px] tracking-[0.2em] uppercase">
              Structure-locked AI redesign
            </span>

            <h1 className="font-editorial text-[2.75rem] leading-[0.98] font-medium tracking-[-0.02em] sm:text-6xl lg:text-[4.25rem]">
              Redesign the room.
              <br />
              <span className="text-primary italic">Keep the architecture.</span>
            </h1>

            <p className="text-muted-foreground max-w-md text-[15px] leading-[1.75]">
              Most AI interiors invent new windows and warp the perspective. This one is
              built the other way round: you enter the real measurements, lock the
              structure, and only the interior changes.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href="/designer" size="lg">
                Open AI Studio
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
              <ButtonLink href="/projects" variant="secondary" size="lg">
                My Projects
              </ButtonLink>
            </div>

            <dl className="border-border-subtle mt-1 grid max-w-sm grid-cols-3 gap-6 border-t pt-6">
              <div className="flex flex-col gap-1">
                <dt className="text-muted-foreground font-mono text-[9px] tracking-[0.16em] uppercase">
                  Modes
                </dt>
                <dd className="font-technical text-xl font-medium">04</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-muted-foreground font-mono text-[9px] tracking-[0.16em] uppercase">
                  Styles
                </dt>
                <dd className="font-technical text-xl font-medium">07</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-muted-foreground font-mono text-[9px] tracking-[0.16em] uppercase">
                  Structure
                </dt>
                <dd className="font-technical text-xl font-medium">Locked</dd>
              </div>
            </dl>
          </div>

          <figure className="flex flex-col gap-3">
            <BeforeAfterSlider
              beforeSrc={HERO_BEFORE}
              afterSrc={HERO_AFTER}
              beforeAlt={HERO_BEFORE_ALT}
              afterAlt={HERO_AFTER_ALT}
              className="shadow-[0_24px_60px_-32px_rgb(24_23_21/0.35)]"
            />
            <figcaption className="text-muted-foreground flex items-center justify-between gap-3 font-mono text-[10px] tracking-wide">
              <span>Drag the handle &middot; arrow keys work too</span>
              <span className="uppercase">Same walls &middot; new interior</span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ================= SAMPLE ROOMS ================= */}
      <section className="border-border-subtle border-b">
        <div className="mx-auto w-full max-w-[1600px] px-5 py-16 sm:px-8">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-3">
              <p className="text-muted-foreground font-mono text-[9px] tracking-[0.2em] uppercase">
                Start in one click
              </p>
              <h2 className="font-editorial text-3xl font-medium tracking-tight sm:text-4xl">
                Three real rooms to try
              </h2>
            </div>
            <p className="text-muted-foreground max-w-sm text-[13px] leading-relaxed">
              Photographed apartments, already measured. Load one and the Studio opens with
              its dimensions, openings and light level filled in.
            </p>
          </div>

          <ul className="grid gap-5 sm:grid-cols-3">
            {SAMPLE_ROOMS.map((room) => (
              <li key={room.id}>
                <Link
                  href="/designer"
                  className="group border-border-subtle bg-surface hover:border-border-strong flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-200 hover:shadow-[0_16px_40px_-24px_rgb(24_23_21/0.3)]"
                >
                  {/* Warm stone behind the photo: a failed load leaves a calm tile. */}
                  <div className="bg-surface-muted relative aspect-[4/3] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local static photo */}
                    <img
                      src={room.beforeSrc}
                      alt={room.beforeAlt}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="text-foreground absolute bottom-3 left-3 rounded-full border border-white/40 bg-white/85 px-2.5 py-1 font-mono text-[9px] tracking-[0.14em] uppercase backdrop-blur">
                      {room.description}
                    </span>
                  </div>

                  <div className="flex flex-1 items-center justify-between gap-3 p-5">
                    <div className="flex flex-col gap-1">
                      <span className="font-editorial text-lg leading-tight font-medium">
                        {room.label}
                      </span>
                      <span className="text-muted-foreground text-[11px]">
                        {room.windows} window{room.windows === 1 ? "" : "s"} &middot;{" "}
                        {room.ceilingHeightM} m ceiling
                      </span>
                    </div>
                    <span className="border-border-subtle text-primary group-hover:border-primary/40 group-hover:bg-accent-soft grid size-8 shrink-0 place-items-center rounded-full border transition-colors">
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ================= MODES ================= */}
      <section className="border-border-subtle border-b">
        <div className="mx-auto w-full max-w-[1600px] px-5 py-16 sm:px-8">
          <div className="mb-9 flex flex-col gap-3">
            <p className="text-muted-foreground font-mono text-[9px] tracking-[0.2em] uppercase">
              Four ways to work
            </p>
            <h2 className="font-editorial text-3xl font-medium tracking-tight sm:text-4xl">
              Pick the job, not just a style
            </h2>
          </div>

          <ul className="grid gap-px overflow-hidden rounded-2xl border border-border-subtle bg-border-subtle sm:grid-cols-2 lg:grid-cols-4">
            {REDESIGN_MODES.map((mode, index) => {
              const Icon = MODE_ICONS[mode.id] ?? Wand2;

              return (
                <li key={mode.id} className="bg-surface">
                  <Link
                    href="/designer"
                    className="group hover:bg-surface-muted flex h-full flex-col gap-4 p-6 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground font-technical text-[10px] tracking-[0.2em]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Icon
                        aria-hidden="true"
                        className="text-muted-foreground group-hover:text-primary size-4 transition-colors"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="font-editorial text-xl leading-tight font-medium">
                        {mode.label}
                      </span>
                      <span className="text-muted-foreground text-[12px] leading-relaxed">
                        {mode.description}
                      </span>
                    </div>

                    <span className="text-muted-foreground group-hover:text-primary mt-auto flex items-center gap-1.5 font-mono text-[9px] tracking-[0.16em] uppercase transition-colors">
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

      {/* ================= STYLES ================= */}
      <section className="border-border-subtle border-b">
        <div className="mx-auto w-full max-w-[1600px] px-5 py-16 sm:px-8">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-3">
              <p className="text-muted-foreground font-mono text-[9px] tracking-[0.2em] uppercase">
                Seven directions
              </p>
              <h2 className="font-editorial text-3xl font-medium tracking-tight sm:text-4xl">
                A style with real materials, not a mood word
              </h2>
            </div>
            <p className="text-muted-foreground max-w-sm text-[13px] leading-relaxed">
              Each style carries its own palette, signature materials and lighting recipe.
              Pick one and the Studio opens with it already selected.
            </p>
          </div>

          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {INTERIOR_STYLES.map((style) => (
              <li key={style.id}>
                <Link
                  href={`/designer?style=${style.id}`}
                  className="group border-border-subtle bg-surface hover:border-border-strong flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-200 hover:shadow-[0_16px_40px_-24px_rgb(24_23_21/0.3)]"
                >
                  {/* Warm stone background shows through if a photo fails. */}
                  <div className="bg-surface-muted relative aspect-[4/3] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local static photo */}
                    <img
                      src={style.previewSrc}
                      alt={style.previewAlt}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent"
                    />
                    <span className="absolute bottom-3 left-3 font-editorial text-lg leading-none font-medium text-white drop-shadow-sm">
                      {style.label}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <p className="text-muted-foreground text-[11px] leading-relaxed">
                      {style.summary}
                    </p>

                    <div className="flex gap-1" aria-hidden="true">
                      {style.palette.map((swatch) => (
                        <span
                          key={swatch.hex}
                          title={`${swatch.name} ${swatch.hex}`}
                          className="border-border-subtle size-4 rounded-sm border"
                          style={{ backgroundColor: swatch.hex }}
                        />
                      ))}
                    </div>

                    <p className="text-muted-foreground mt-auto font-mono text-[9px] leading-relaxed tracking-wide">
                      {style.signatureMaterials.slice(0, 3).join(" · ")}
                    </p>
                  </div>
                </Link>
              </li>
            ))}

            {/* Closing tile: the catalogue is complete, so offer the next step. */}
            <li className="sm:col-span-2 lg:col-span-1">
              <Link
                href="/designer"
                className="group border-border-strong hover:bg-surface-muted flex h-full min-h-[16rem] flex-col justify-between gap-4 rounded-2xl border border-dashed p-6 transition-colors"
              >
                <span className="text-muted-foreground font-mono text-[9px] tracking-[0.2em] uppercase">
                  Or start from your own
                </span>
                <span className="font-editorial text-2xl leading-tight font-medium">
                  Upload a photo of the room you actually live in.
                </span>
                <span className="text-primary flex items-center gap-1.5 font-mono text-[9px] tracking-[0.16em] uppercase">
                  Open the Studio
                  <ArrowRight aria-hidden="true" className="size-3" />
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* ================= ARCHITECTURE FIRST ================= */}
      <section>
        <div className="mx-auto w-full max-w-[1600px] px-5 py-20 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-20">
            <div className="flex flex-col gap-5">
              <p className="text-muted-foreground font-mono text-[9px] tracking-[0.2em] uppercase">
                Architecture first
              </p>
              <h2 className="font-editorial text-3xl leading-[1.1] font-medium tracking-tight sm:text-[2.75rem]">
                The room is the constraint, not the suggestion
              </h2>
              <p className="text-muted-foreground max-w-md text-[14px] leading-[1.8]">
                A render is only useful if it fits the room you actually have. Every
                generation is built from your measurements, and the structure lock keeps
                walls, openings, ceiling and camera angle exactly where they are.
              </p>
              <ButtonLink href="/designer" variant="secondary" size="md" className="w-fit">
                Open the Studio
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>

            <ul className="flex flex-col gap-px overflow-hidden rounded-2xl border border-border-subtle bg-border-subtle">
              {ARCHITECTURE_POINTS.map((point) => (
                <li key={point.title} className="bg-surface flex gap-4 p-6">
                  <span className="border-border-subtle bg-surface-muted text-primary grid size-9 shrink-0 place-items-center rounded-lg border">
                    <point.icon aria-hidden="true" className="size-4" />
                  </span>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold">{point.title}</span>
                    <span className="text-muted-foreground text-[12px] leading-relaxed">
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
