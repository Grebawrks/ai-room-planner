import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Form primitives.
 *
 * On paper, a field needs a visible resting edge: a white input on a white card
 * disappears. The border is a warm stone hairline and the focus ring is bronze,
 * so the control never relies on a shadow to be findable.
 */

const FIELD_BASE =
  "h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-muted-foreground/60 transition-colors hover:border-[#C4BBA9] focus-visible:border-primary focus-visible:outline-none disabled:opacity-50";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(FIELD_BASE, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(FIELD_BASE, "appearance-none pr-9", className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(FIELD_BASE, "min-h-20 resize-y py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

/** Label + control + hint/error, with the error wired up for screen readers. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-medium">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="text-muted-foreground text-[11px] leading-snug">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-danger text-[11px]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Labelled switch used for the Structure Lock toggle. */
interface SwitchProps {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export function Switch({ id, checked, onCheckedChange, label, description }: SwitchProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="cursor-pointer text-xs font-medium">
          {label}
        </label>
        {description ? (
          <p className="text-muted-foreground text-[11px] leading-snug">{description}</p>
        ) : null}
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors",
          checked
            ? "border-primary/50 bg-primary"
            : "border-border-strong bg-[#E2DCD2] hover:bg-[#D6CEC2]",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-0.5 size-3.5 rounded-full bg-white shadow-[0_1px_2px_rgb(24_23_21/0.2)] transition-transform",
            checked ? "translate-x-[18px]" : "translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}
