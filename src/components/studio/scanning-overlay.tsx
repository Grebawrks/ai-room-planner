"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Scanning overlay shown while a render is in flight.
 *
 * The step list is a *progress narrative*, not a real progress bar: the API call
 * is a single request, so inventing a percentage would be dishonest. Steps
 * advance on a timer and the last one stays until the request settles.
 *
 * On the light theme this is a sheet of tracing paper over the photograph: a
 * warm alabaster veil, one bronze sweep, and a short list of what the model is
 * actually doing.
 */

const STEPS = [
  "Reading room geometry",
  "Locking walls, openings and ceiling",
  "Composing the layout",
  "Applying style and materials",
  "Rendering at full resolution",
];

/** Milliseconds between step advances. */
const STEP_INTERVAL_MS = 2600;

export function ScanningOverlay({ label }: { label?: string }) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStepIndex((current) => Math.min(current + 1, STEPS.length - 1));
    }, STEP_INTERVAL_MS);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="bg-background/90 absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 overflow-hidden backdrop-blur-sm">
      {/* Sweeping scan line */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="studio-scan-line via-primary/12 h-1/2 w-full bg-gradient-to-b from-transparent to-transparent" />
      </div>

      <div className="border-primary/25 bg-accent-soft relative grid size-12 place-items-center rounded-full border">
        <Loader2 aria-hidden="true" className="text-primary size-5 animate-spin" />
      </div>

      <div className="relative flex flex-col items-center gap-3">
        <p className="font-editorial text-lg font-medium">{label ?? "Rendering your redesign"}</p>

        <ol className="flex flex-col gap-1.5" aria-live="polite">
          {STEPS.map((step, index) => {
            const isDone = index < stepIndex;
            const isCurrent = index === stepIndex;

            return (
              <li
                key={step}
                className={
                  isDone
                    ? "text-muted-foreground/50 font-mono text-[10px] line-through"
                    : isCurrent
                      ? "text-primary font-mono text-[10px]"
                      : "text-muted-foreground/40 font-mono text-[10px]"
                }
              >
                {isDone ? "✓" : isCurrent ? "▸" : "·"} {step}
              </li>
            );
          })}
        </ol>
      </div>

      <p className="text-muted-foreground/70 absolute bottom-4 font-mono text-[10px]">
        usually 15–40 seconds
      </p>
    </div>
  );
}
