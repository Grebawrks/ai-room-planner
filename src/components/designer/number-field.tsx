"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

interface NumberFieldProps {
  id?: string;
  value: number | null;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  /** Report `0` when the field is cleared, so optional numbers can become `null`. */
  allowEmpty?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Numeric input that is comfortable to type in.
 *
 * A plain `value={number}` input fights the user: clearing it turns the value
 * into `NaN` and the caret jumps. This keeps the raw string locally while
 * typing and only reports a parsed number upward.
 *
 * The ref remembers the last value we emitted, so an external change (reset,
 * loading a draft, a step button) still updates the field while ordinary typing
 * does not get overwritten mid-keystroke.
 */
export function NumberField({
  id,
  value,
  onChange,
  min,
  max,
  step = 0.1,
  placeholder,
  allowEmpty = false,
  className,
  ariaLabel,
}: NumberFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  const [raw, setRaw] = useState<string>(value === null ? "" : String(value));
  const lastEmitted = useRef<number | null>(value);

  useEffect(() => {
    if (value === lastEmitted.current) return;

    lastEmitted.current = value;
    setRaw(value === null ? "" : String(value));
  }, [value]);

  function commit(nextRaw: string) {
    setRaw(nextRaw);

    const trimmed = nextRaw.trim().replace(",", ".");

    if (trimmed === "") {
      if (allowEmpty) {
        lastEmitted.current = 0;
        onChange(0);
      }
      return;
    }

    const parsed = Number(trimmed);

    if (Number.isFinite(parsed)) {
      lastEmitted.current = parsed;
      onChange(parsed);
    }
  }

  return (
    <Input
      id={fieldId}
      type="number"
      inputMode="decimal"
      value={raw}
      min={min}
      max={max}
      step={step}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(event) => commit(event.target.value)}
      onBlur={() => {
        // Normalise the display so "4." becomes "4".
        const trimmed = raw.trim().replace(",", ".");
        if (trimmed === "") return;

        const parsed = Number(trimmed);
        if (Number.isFinite(parsed)) setRaw(String(parsed));
      }}
      className={cn(className)}
    />
  );
}
