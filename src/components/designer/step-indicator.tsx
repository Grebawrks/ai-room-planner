"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { DESIGNER_STEPS } from "@/types/architecture";

interface StepIndicatorProps {
  /** Index of the step currently being edited. */
  currentIndex: number;
  /** Highest step the user has unlocked by completing the earlier ones. */
  reachableIndex: number;
  /** Called when the user clicks a reachable step. */
  onSelect: (index: number) => void;
}

/**
 * Horizontal progress indicator for the five designer steps.
 *
 * Completed, current and upcoming steps are visually distinct, and only
 * reachable steps are interactive. The whole thing collapses to a compact
 * "Step X of 5" label on narrow screens so it never wraps awkwardly.
 */
export function StepIndicator({
  currentIndex,
  reachableIndex,
  onSelect,
}: StepIndicatorProps) {
  return (
    <nav aria-label="Designer progress">
      <ol className="hidden items-center gap-1 sm:flex">
        {DESIGNER_STEPS.map((step, index) => {
          const isComplete = index < currentIndex;
          const isCurrent = index === currentIndex;
          const isReachable = index <= reachableIndex;

          return (
            <li key={step.id} className="flex min-w-0 flex-1 items-center gap-1">
              <button
                type="button"
                onClick={() => isReachable && onSelect(index)}
                disabled={!isReachable}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
                  isReachable ? "hover:bg-surface-muted" : "cursor-not-allowed",
                  !isReachable && "opacity-50",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                    isComplete && "border-primary bg-primary text-primary-foreground",
                    isCurrent && "border-primary text-primary",
                    !isComplete && !isCurrent && "border-border-subtle text-muted-foreground",
                  )}
                >
                  {isComplete ? <Check className="size-3.5" /> : index + 1}
                </span>

                <span className="flex min-w-0 flex-col">
                  <span
                    className={cn(
                      "truncate text-sm font-medium",
                      isCurrent ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {step.title}
                  </span>
                  <span className="text-muted-foreground truncate text-[11px]">
                    {step.description}
                  </span>
                </span>
              </button>

              {index < DESIGNER_STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-px w-4 shrink-0",
                    isComplete ? "bg-primary" : "bg-border",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* Compact variant for small screens. */}
      <div className="flex items-center justify-between gap-3 sm:hidden">
        <p className="text-sm font-medium">
          Step {currentIndex + 1} of {DESIGNER_STEPS.length}:{" "}
          {DESIGNER_STEPS[currentIndex].title}
        </p>
        <div className="flex gap-1" aria-hidden="true">
          {DESIGNER_STEPS.map((step, index) => (
            <span
              key={step.id}
              className={cn(
                "h-1.5 w-6 rounded-full",
                index <= currentIndex ? "bg-primary" : "bg-border",
              )}
            />
          ))}
        </div>
      </div>
    </nav>
  );
}
