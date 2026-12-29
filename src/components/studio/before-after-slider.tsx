"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

import {
  clampPercent,
  percentAfterKey,
  percentFromClientX,
  resolveLayers,
  type SliderViewMode,
} from "@/lib/studio/slider";
import { cn } from "@/lib/utils";

export interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt?: string;
  afterAlt?: string;
  /** Controlled view mode: split, before only, after only. */
  mode?: SliderViewMode;
  /** Initial handle position in percent. */
  initialPercent?: number;
  className?: string;
  /** Hide the floating labels, e.g. in a dense card. */
  compact?: boolean;
  onPercentChange?: (percent: number) => void;
}

/**
 * Before/after comparison slider.
 *
 * Works with mouse, touch and keyboard. Pointer events are used rather than
 * separate mouse/touch handlers so a drag continues correctly when the pointer
 * leaves the element, and the geometry itself lives in `lib/studio/slider.ts`
 * where it is unit tested.
 *
 * The chrome is deliberately minimal so the photographs carry the comparison:
 * a hairline bronze divider, a white porcelain handle with a soft shadow, and
 * translucent labels that stay legible over both bright and dark interiors.
 */
export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeAlt = "Before",
  afterAlt = "After",
  mode = "split",
  initialPercent = 50,
  className,
  compact = false,
  onPercentChange,
}: BeforeAfterSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [percent, setPercent] = useState(() => clampPercent(initialPercent));
  const [isDragging, setIsDragging] = useState(false);
  const labelId = useId();

  const layers = resolveLayers(mode, percent);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const next = percentFromClientX(clientX, rect, percent);

      setPercent(next);
      onPercentChange?.(next);
    },
    [percent, onPercentChange],
  );

  // Global listeners keep the drag alive outside the element bounds.
  useEffect(() => {
    if (!isDragging) return;

    function handleMove(event: PointerEvent) {
      updateFromClientX(event.clientX);
    }

    function handleUp() {
      setIsDragging(false);
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [isDragging, updateFromClientX]);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (mode !== "split") return;

    event.preventDefault();
    setIsDragging(true);
    updateFromClientX(event.clientX);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (mode !== "split") return;

    const next = percentAfterKey(percent, event.key);
    if (next === null) return;

    event.preventDefault();
    setPercent(next);
    onPercentChange?.(next);
  }

  return (
    <div
      className={cn(
        "group border-border-subtle bg-surface-muted relative overflow-hidden rounded-xl border select-none",
        className,
      )}
    >
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        className={cn(
          "relative aspect-[3/2] w-full touch-none",
          mode === "split" ? (isDragging ? "cursor-grabbing" : "cursor-ew-resize") : "",
        )}
      >
        {/* Before layer (always underneath) */}
        {layers.showBefore ? (
          // eslint-disable-next-line @next/next/no-img-element -- local photo, never a remote asset
          <img
            src={beforeSrc}
            alt={beforeAlt}
            className="absolute inset-0 size-full object-cover"
            draggable={false}
          />
        ) : null}

        {/* After layer, clipped from the left at the handle */}
        {/* eslint-disable-next-line @next/next/no-img-element -- local photo, never a remote asset */}
        <img
          src={afterSrc}
          alt={afterAlt}
          className="absolute inset-0 size-full object-cover"
          style={{
            clipPath: `inset(0 0 0 ${layers.afterClipPercent}%)`,
          }}
          draggable={false}
        />

        {/* Handle */}
        {layers.showHandle ? (
          <div
            className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-primary/90 shadow-[0_0_0_1px_rgb(255_255_255/0.5)]"
            style={{ left: `${percent}%` }}
          >
            <div
              role="slider"
              tabIndex={0}
              aria-label="Before and after comparison"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
              aria-valuetext={`${Math.round(percent)}% redesigned`}
              aria-describedby={labelId}
              onKeyDown={handleKeyDown}
              className={cn(
                "pointer-events-auto absolute top-1/2 left-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2",
                "place-items-center rounded-full border border-white/70 bg-white/95 backdrop-blur",
                "shadow-[0_2px_12px_rgb(24_23_21/0.3)] transition-transform",
                "hover:scale-105 focus-visible:scale-105",
              )}
            >
              <span aria-hidden="true" className="text-primary font-mono text-[10px]">
                ◀▶
              </span>
            </div>
          </div>
        ) : null}

        {/* Labels */}
        {!compact && layers.showBefore ? (
          <span className="text-foreground pointer-events-none absolute top-3 left-3 rounded-full border border-white/50 bg-white/85 px-2.5 py-1 font-mono text-[9px] tracking-[0.16em] uppercase backdrop-blur">
            Before
          </span>
        ) : null}

        {!compact ? (
          <span className="pointer-events-none absolute top-3 right-3 rounded-full border border-white/25 bg-[#181715]/70 px-2.5 py-1 font-mono text-[9px] tracking-[0.16em] text-white uppercase backdrop-blur">
            After
          </span>
        ) : null}

        <span id={labelId} className="sr-only">
          Use the arrow keys to move the comparison handle, Home and End to jump to
          either side.
        </span>
      </div>
    </div>
  );
}
